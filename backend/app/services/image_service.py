"""Image processing service for thumbnails and optimization."""

import os
from pathlib import Path
from typing import Optional, Tuple

from PIL import Image, ImageOps
from PIL.ExifTags import TAGS

from app.config import settings


class ImageService:
    """Service for image processing and thumbnail generation."""

    def __init__(self):
        """Initialize image service."""
        self.thumbnail_sizes = {
            "small": (150, 150),
            "medium": (300, 300),
            "large": (600, 600),
        }
        self.thumbnail_dir = Path(settings.thumbnail_dir)
        self.thumbnail_dir.mkdir(parents=True, exist_ok=True)

    def _get_image_info(self, image_path: str) -> dict:
        """Extract image information and metadata."""
        try:
            with Image.open(image_path) as img:
                # Basic image info
                info = {
                    "width": img.width,
                    "height": img.height,
                    "format": img.format,
                    "mode": img.mode,
                    "size": os.path.getsize(image_path),
                }
                
                # EXIF data
                exif_data = {}
                if hasattr(img, "_getexif") and img._getexif() is not None:
                    exif = img._getexif()
                    for tag_id, value in exif.items():
                        tag = TAGS.get(tag_id, tag_id)
                        exif_data[tag] = value
                
                info["exif"] = exif_data
                
                return info
                
        except Exception as e:
            return {"error": str(e)}

    def _is_valid_image(self, image_path: str) -> bool:
        """Check if file is a valid image."""
        try:
            with Image.open(image_path) as img:
                img.verify()
            return True
        except Exception:
            return False

    def _generate_thumbnail(
        self, image_path: str, size: Tuple[int, int], quality: int = 85
    ) -> str:
        """Generate thumbnail for an image."""
        try:
            with Image.open(image_path) as img:
                # Convert to RGB if necessary
                if img.mode in ("RGBA", "P"):
                    img = img.convert("RGB")
                
                # Create thumbnail
                img.thumbnail(size, Image.Resampling.LANCZOS)
                
                # Generate thumbnail filename
                image_name = Path(image_path).stem
                thumbnail_name = f"{image_name}_thumb_{size[0]}x{size[1]}.jpg"
                thumbnail_path = self.thumbnail_dir / thumbnail_name
                
                # Save thumbnail
                img.save(thumbnail_path, "JPEG", quality=quality, optimize=True)
                
                return str(thumbnail_path)
                
        except Exception as e:
            raise ValueError(f"Failed to generate thumbnail: {str(e)}")

    def create_thumbnails(self, image_path: str) -> dict:
        """Create thumbnails for an image in different sizes."""
        if not self._is_valid_image(image_path):
            raise ValueError("Invalid image file")
        
        thumbnails = {}
        
        for size_name, size in self.thumbnail_sizes.items():
            try:
                thumbnail_path = self._generate_thumbnail(image_path, size)
                thumbnails[size_name] = {
                    "path": thumbnail_path,
                    "size": size,
                    "url": f"/thumbnails/{Path(thumbnail_path).name}",
                }
            except Exception as e:
                thumbnails[size_name] = {"error": str(e)}
        
        return thumbnails

    def optimize_image(
        self,
        image_path: str,
        max_width: Optional[int] = None,
        max_height: Optional[int] = None,
        quality: int = 85,
    ) -> str:
        """Optimize image for web delivery."""
        try:
            with Image.open(image_path) as img:
                # Convert to RGB if necessary
                if img.mode in ("RGBA", "P"):
                    img = img.convert("RGB")
                
                # Resize if needed
                if max_width or max_height:
                    img.thumbnail(
                        (max_width or img.width, max_height or img.height),
                        Image.Resampling.LANCZOS,
                    )
                
                # Auto-orient based on EXIF data
                img = ImageOps.exif_transpose(img)
                
                # Generate optimized filename
                image_name = Path(image_path).stem
                optimized_name = f"{image_name}_optimized.jpg"
                optimized_path = Path(image_path).parent / optimized_name
                
                # Save optimized image
                img.save(optimized_path, "JPEG", quality=quality, optimize=True)
                
                return str(optimized_path)
                
        except Exception as e:
            raise ValueError(f"Failed to optimize image: {str(e)}")

    def get_image_dimensions(self, image_path: str) -> Tuple[int, int]:
        """Get image dimensions."""
        try:
            with Image.open(image_path) as img:
                return img.size
        except Exception:
            return (0, 0)

    def validate_image_file(self, image_path: str) -> Tuple[bool, str]:
        """Validate image file for security and format."""
        try:
            # Check if file exists
            if not os.path.exists(image_path):
                return False, "Image file does not exist"
            
            # Check file size
            file_size = os.path.getsize(image_path)
            if file_size > settings.max_file_size:
                return False, f"Image file too large: {file_size} bytes"
            
            # Validate image format
            if not self._is_valid_image(image_path):
                return False, "Invalid image format"
            
            # Check for suspicious content
            with Image.open(image_path) as img:
                # Check dimensions (prevent extremely large images)
                if img.width > 10000 or img.height > 10000:
                    return False, "Image dimensions too large"
                
                # Check for embedded scripts in EXIF
                if hasattr(img, "_getexif") and img._getexif() is not None:
                    exif = img._getexif()
                    for tag_id, value in exif.items():
                        tag = TAGS.get(tag_id, tag_id)
                        if isinstance(value, str) and any(
                            script in value.lower()
                            for script in ["<script", "javascript:", "vbscript:"]
                        ):
                            return False, "Image contains suspicious EXIF data"
            
            return True, "Image is valid"
            
        except Exception as e:
            return False, f"Image validation error: {str(e)}"

    def cleanup_thumbnails(self, image_path: str) -> None:
        """Clean up thumbnails for a specific image."""
        try:
            image_name = Path(image_path).stem
            
            for size_name, size in self.thumbnail_sizes.items():
                thumbnail_name = f"{image_name}_thumb_{size[0]}x{size[1]}.jpg"
                thumbnail_path = self.thumbnail_dir / thumbnail_name
                
                if thumbnail_path.exists():
                    thumbnail_path.unlink()
                    
        except Exception as e:
            # Log error but don't raise
            pass  # Silently ignore cleanup errors

    def get_thumbnail_info(self, image_path: str) -> dict:
        """Get information about available thumbnails."""
        image_name = Path(image_path).stem
        thumbnails = {}
        
        for size_name, size in self.thumbnail_sizes.items():
            thumbnail_name = f"{image_name}_thumb_{size[0]}x{size[1]}.jpg"
            thumbnail_path = self.thumbnail_dir / thumbnail_name
            
            if thumbnail_path.exists():
                thumbnails[size_name] = {
                    "path": str(thumbnail_path),
                    "size": size,
                    "url": f"/thumbnails/{thumbnail_name}",
                    "file_size": thumbnail_path.stat().st_size,
                }
        
        return thumbnails
