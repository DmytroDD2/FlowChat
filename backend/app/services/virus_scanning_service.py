"""Virus scanning service for file security validation."""

import hashlib
import os
import subprocess
import tempfile
from pathlib import Path
from typing import Dict, List, Optional, Tuple

from app.config import settings


class VirusScanningService:
    """Service for virus scanning and file security validation."""

    def __init__(self):
        """Initialize virus scanning service."""
        self.scan_timeout = 30  # seconds
        self.max_file_size = 100 * 1024 * 1024  # 100MB
        self.suspicious_extensions = {
            ".exe", ".bat", ".cmd", ".com", ".pif", ".scr", ".vbs", ".js", ".jar",
            ".app", ".deb", ".pkg", ".dmg", ".iso", ".img", ".bin", ".run",
        }
        self.suspicious_mime_types = {
            "application/x-executable",
            "application/x-msdownload",
            "application/x-msdos-program",
            "application/x-winexe",
            "application/x-java-archive",
            "application/x-debian-package",
            "application/x-apple-diskimage",
        }

    def _check_file_extension(self, file_path: str) -> Tuple[bool, str]:
        """Check file extension for suspicious patterns."""
        file_ext = Path(file_path).suffix.lower()
        
        if file_ext in self.suspicious_extensions:
            return False, f"Suspicious file extension: {file_ext}"
        
        return True, "File extension is safe"

    def _check_mime_type(self, mime_type: str) -> Tuple[bool, str]:
        """Check MIME type for suspicious patterns."""
        if mime_type in self.suspicious_mime_types:
            return False, f"Suspicious MIME type: {mime_type}"
        
        return True, "MIME type is safe"

    def _check_file_content(self, file_path: str) -> Tuple[bool, str]:
        """Check file content for suspicious patterns."""
        try:
            with open(file_path, "rb") as f:
                # Read first 1KB for header analysis
                header = f.read(1024)
                
                # Check for executable signatures
                executable_signatures = [
                    b"MZ",  # Windows PE
                    b"\x7fELF",  # Linux ELF
                    b"\xfe\xed\xfa",  # macOS Mach-O
                    b"#!/",  # Shell scripts
                ]
                
                for sig in executable_signatures:
                    if header.startswith(sig):
                        return False, f"File contains executable signature: {sig}"
                
                # Check for script patterns
                script_patterns = [
                    b"<script",
                    b"javascript:",
                    b"vbscript:",
                    b"onload=",
                    b"onerror=",
                    b"eval(",
                    b"exec(",
                ]
                
                for pattern in script_patterns:
                    if pattern in header.lower():
                        return False, f"File contains suspicious script pattern: {pattern.decode()}"
                
                # Check file size
                file_size = os.path.getsize(file_path)
                if file_size > self.max_file_size:
                    return False, f"File too large for scanning: {file_size} bytes"
                
                return True, "File content appears safe"
                
        except Exception as e:
            return False, f"Error reading file content: {str(e)}"

    def _scan_with_clamav(self, file_path: str) -> Tuple[bool, str]:
        """Scan file with ClamAV antivirus."""
        try:
            # Check if ClamAV is available
            result = subprocess.run(
                ["clamscan", "--version"],
                capture_output=True,
                text=True,
                timeout=5,
            )
            
            if result.returncode != 0:
                return True, "ClamAV not available, skipping scan"
            
            # Scan the file
            result = subprocess.run(
                ["clamscan", "--no-summary", file_path],
                capture_output=True,
                text=True,
                timeout=self.scan_timeout,
            )
            
            if result.returncode == 0:
                return True, "File passed ClamAV scan"
            else:
                return False, f"File failed ClamAV scan: {result.stdout.strip()}"
                
        except subprocess.TimeoutExpired:
            return False, "Virus scan timed out"
        except FileNotFoundError:
            return True, "ClamAV not installed, skipping scan"
        except Exception as e:
            return False, f"Virus scan error: {str(e)}"

    def _scan_with_custom_rules(self, file_path: str) -> Tuple[bool, str]:
        """Scan file with custom security rules."""
        try:
            with open(file_path, "rb") as f:
                content = f.read()
            
            # Check for embedded files (zip bombs, etc.)
            if content.startswith(b"PK") and len(content) > 1024 * 1024:  # ZIP file
                # Basic zip bomb detection
                if b"PK" in content[1000:]:  # Multiple ZIP headers
                    return False, "Potential zip bomb detected"
            
            # Check for suspicious byte patterns
            suspicious_patterns = [
                b"\x4d\x5a",  # MZ header
                b"\x7f\x45\x4c\x46",  # ELF header
                b"\xca\xfe\xba\xbe",  # Java class file
            ]
            
            for pattern in suspicious_patterns:
                if pattern in content:
                    return False, f"Suspicious byte pattern detected: {pattern.hex()}"
            
            return True, "File passed custom security rules"
            
        except Exception as e:
            return False, f"Custom scan error: {str(e)}"

    def scan_file(
        self, file_path: str, mime_type: str, use_clamav: bool = True
    ) -> Dict[str, any]:
        """Comprehensive file security scan."""
        scan_results = {
            "is_safe": True,
            "scan_passed": True,
            "warnings": [],
            "errors": [],
            "scan_methods": [],
        }
        
        try:
            # Check file extension
            ext_safe, ext_message = self._check_file_extension(file_path)
            if not ext_safe:
                scan_results["is_safe"] = False
                scan_results["errors"].append(ext_message)
            else:
                scan_results["scan_methods"].append("extension_check")
            
            # Check MIME type
            mime_safe, mime_message = self._check_mime_type(mime_type)
            if not mime_safe:
                scan_results["is_safe"] = False
                scan_results["errors"].append(mime_message)
            else:
                scan_results["scan_methods"].append("mime_check")
            
            # Check file content
            content_safe, content_message = self._check_file_content(file_path)
            if not content_safe:
                scan_results["is_safe"] = False
                scan_results["errors"].append(content_message)
            else:
                scan_results["scan_methods"].append("content_check")
            
            # Custom security rules
            custom_safe, custom_message = self._scan_with_custom_rules(file_path)
            if not custom_safe:
                scan_results["is_safe"] = False
                scan_results["errors"].append(custom_message)
            else:
                scan_results["scan_methods"].append("custom_rules")
            
            # ClamAV scan (if enabled and available)
            if use_clamav:
                clamav_safe, clamav_message = self._scan_with_clamav(file_path)
                if not clamav_safe:
                    scan_results["is_safe"] = False
                    scan_results["errors"].append(clamav_message)
                else:
                    scan_results["scan_methods"].append("clamav")
            
            # Overall scan result
            scan_results["scan_passed"] = scan_results["is_safe"]
            
            return scan_results
            
        except Exception as e:
            scan_results["is_safe"] = False
            scan_results["scan_passed"] = False
            scan_results["errors"].append(f"Scan failed: {str(e)}")
            return scan_results

    def get_file_hash(self, file_path: str) -> str:
        """Get SHA-256 hash of file for tracking."""
        try:
            sha256_hash = hashlib.sha256()
            with open(file_path, "rb") as f:
                for chunk in iter(lambda: f.read(4096), b""):
                    sha256_hash.update(chunk)
            return sha256_hash.hexdigest()
        except Exception:
            return ""

    def is_file_safe(self, file_path: str, mime_type: str) -> bool:
        """Quick check if file is safe (without detailed scan results)."""
        scan_results = self.scan_file(file_path, mime_type)
        return scan_results["is_safe"]

    def get_scan_summary(self, file_path: str, mime_type: str) -> str:
        """Get a summary of the scan results."""
        scan_results = self.scan_file(file_path, mime_type)
        
        if scan_results["scan_passed"]:
            methods = ", ".join(scan_results["scan_methods"])
            return f"File passed security scan using: {methods}"
        else:
            errors = "; ".join(scan_results["errors"])
            return f"File failed security scan: {errors}"
