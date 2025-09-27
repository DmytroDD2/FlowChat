"""File upload and management API routes."""

import logging
import os
from typing import Annotated, List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from fastapi.responses import FileResponse as StreamingFileResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.auth.dependencies import get_current_active_user, get_current_user
from app.database.connection import get_db
from app.models.user import User
from app.schemas.base import BaseResponse
from app.schemas.file import (
    FileDeleteRequest,
    FileDownloadRequest,
    FileListResponse,
    FileResponse as FileSchema,
    FileSearchRequest,
    FileUpdate,
    FileUploadResponse,
)
from app.services.file_service import FileService
from app.services.image_service import ImageService
from app.services.virus_scanning_service import VirusScanningService
from app.config import settings

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/files", tags=["files"])

# Initialize services
file_service = FileService()
image_service = ImageService()
virus_scanner = VirusScanningService()


@router.post("/upload", response_model=FileUploadResponse)
async def upload_file(
    file: UploadFile = File(...),
    current_user: Annotated[User, Depends(get_current_active_user)] = None,
    db: Annotated[AsyncSession, Depends(get_db)] = None,
) -> FileUploadResponse:
    """Upload a file."""
    try:
        # Validate file
        if not file.filename:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="No file provided"
            )
        
        # Read file content
        file_content = await file.read()
        
        # Validate MIME type
        if not file.content_type:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Could not determine file type"
            )
        
        # Upload file
        file_record = await file_service.upload_file(
            file_content=file_content,
            original_name=file.filename,
            mime_type=file.content_type,
            uploaded_by=current_user.id,
            db=db,
        )
        
        # Generate thumbnails for images
        if file_record.file_type == "image":
            try:
                thumbnails = image_service.create_thumbnails(file_record.file_path)
                # Update file record with thumbnail info
                file_record.thumbnail_path = thumbnails.get("medium", {}).get("path")
                await db.commit()
            except Exception as e:
                # Log error but don't fail upload
                logger.warning(f"Thumbnail generation failed: {e}")
        
        # Create response
        file_schema = FileSchema.from_orm(file_record)
        
        return FileUploadResponse(
            success=True,
            message="File uploaded successfully",
            file=file_schema,
        )
        
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e)
        )
    except Exception as e:
        # Check if it's a database constraint error
        if "duplicate key" in str(e).lower() or "unique constraint" in str(e).lower():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="File with this name already exists. Please try again."
            )
        
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"File upload failed: {str(e)}"
        )


@router.get("/{file_uuid}", response_model=FileSchema)
async def get_file(
    file_uuid: UUID,
    current_user: Annotated[User, Depends(get_current_user)] = None,
    db: Annotated[AsyncSession, Depends(get_db)] = None,
) -> FileSchema:
    """Get file information."""
    file_record = await file_service.get_file(file_uuid, db)
    
    if not file_record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="File not found"
        )
    
    # Check access permissions
    if not file_record.is_public and file_record.uploaded_by != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied"
        )
    
    # Update access time
    await file_service.update_access_time(file_uuid, db)
    
    return FileSchema.from_orm(file_record)


@router.get("/{file_uuid}/download")
async def download_file(
    file_uuid: UUID,
    access_token: Optional[str] = Query(None),
    current_user: Annotated[User, Depends(get_current_user)] = None,
    db: Annotated[AsyncSession, Depends(get_db)] = None,
):
    """Download a file."""
    file_record = await file_service.get_file(file_uuid, db)
    
    if not file_record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="File not found"
        )
    
    # Check access permissions
    if not file_record.is_public:
        if file_record.uploaded_by != current_user.id:
            if not access_token or access_token != file_record.access_token:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Access denied"
                )
    
    # Check if file exists on disk
    if not os.path.exists(file_record.file_path):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="File not found on disk"
        )
    
    # Update access time
    await file_service.update_access_time(file_uuid, db)
    
    # Return actual file using FastAPI's FileResponse
    return StreamingFileResponse(
        path=file_record.file_path,
        filename=file_record.original_name,
        media_type=file_record.mime_type,
    )


@router.get("/serve/{file_path:path}")
async def serve_file(
    file_path: str,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    """Serve a file by path with authentication."""
    # Construct full file path
    full_path = os.path.join(settings.upload_dir, file_path)
    
    # Check if file exists
    if not os.path.exists(full_path):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="File not found"
        )
    
    # For now, allow access to any authenticated user
    # In production, you might want to check file ownership or permissions
    
    # Determine MIME type
    import mimetypes
    mime_type, _ = mimetypes.guess_type(full_path)
    if not mime_type:
        mime_type = "application/octet-stream"
    
    # Return file
    return StreamingFileResponse(
        path=full_path,
        media_type=mime_type,
    )


@router.get("/{file_uuid}/thumbnail")
async def get_file_thumbnail(
    file_uuid: UUID,
    size: str = Query("medium", regex="^(small|medium|large)$"),
    access_token: Optional[str] = Query(None),
    current_user: Annotated[User, Depends(get_current_user)] = None,
    db: Annotated[AsyncSession, Depends(get_db)] = None,
):
    """Get file thumbnail."""
    file_record = await file_service.get_file(file_uuid, db)
    
    if not file_record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="File not found"
        )
    
    # Check access permissions (same logic as download endpoint)
    if not file_record.is_public:
        if file_record.uploaded_by != current_user.id:
            if not access_token or access_token != file_record.access_token:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Access denied"
                )
    
    # Check if it's an image
    if file_record.file_type != "image":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File is not an image"
        )
    
    # Get thumbnail info
    thumbnail_info = image_service.get_thumbnail_info(file_record.file_path)
    
    if size not in thumbnail_info:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Thumbnail size '{size}' not available"
        )
    
    thumbnail_path = thumbnail_info[size]["path"]
    
    if not os.path.exists(thumbnail_path):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Thumbnail not found on disk"
        )
    
    return StreamingFileResponse(
        path=thumbnail_path,
        filename=f"thumb_{size}_{file_record.original_name}",
        media_type="image/jpeg",
    )


@router.put("/{file_uuid}", response_model=FileSchema)
async def update_file(
    file_uuid: UUID,
    file_update: FileUpdate,
    current_user: Annotated[User, Depends(get_current_active_user)] = None,
    db: Annotated[AsyncSession, Depends(get_db)] = None,
) -> FileSchema:
    """Update file metadata."""
    file_record = await file_service.get_file(file_uuid, db)
    
    if not file_record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="File not found"
        )
    
    # Check ownership
    if file_record.uploaded_by != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied"
        )
    
    # Update file
    updated_file = await file_service.update_file(file_uuid, file_update, db)
    
    if not updated_file:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="File not found"
        )
    
    return FileSchema.from_orm(updated_file)


@router.delete("/{file_uuid}", response_model=BaseResponse)
async def delete_file(
    file_uuid: UUID,
    permanent: bool = Query(False),
    current_user: Annotated[User, Depends(get_current_active_user)] = None,
    db: Annotated[AsyncSession, Depends(get_db)] = None,
) -> BaseResponse:
    """Delete a file."""
    file_record = await file_service.get_file(file_uuid, db)
    
    if not file_record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="File not found"
        )
    
    # Check ownership
    if file_record.uploaded_by != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied"
        )
    
    # Delete file
    success = await file_service.delete_file(file_uuid, permanent, db)
    
    if not success:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to delete file"
        )
    
    return BaseResponse(
        success=True,
        message="File deleted successfully"
    )


@router.get("/", response_model=FileListResponse)
async def list_files(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    query: Optional[str] = Query(None),
    file_type: Optional[str] = Query(None),
    mime_type: Optional[str] = Query(None),
    is_public: Optional[bool] = Query(None),
    sort_by: str = Query("uploaded_at"),
    sort_order: str = Query("desc", regex="^(asc|desc)$"),
    current_user: Annotated[User, Depends(get_current_user)] = None,
    db: Annotated[AsyncSession, Depends(get_db)] = None,
) -> FileListResponse:
    """List files with filtering and pagination."""
    # Create search request
    search_request = FileSearchRequest(
        query=query,
        file_type=file_type,
        mime_type=mime_type,
        is_public=is_public,
        page=page,
        per_page=per_page,
        sort_by=sort_by,
        sort_order=sort_order,
    )
    
    # Search files
    files, total = await file_service.search_files(search_request, db)
    
    # Filter by user if not admin (for now, just show user's files)
    user_files = [f for f in files if f.uploaded_by == current_user.id]
    
    return FileListResponse(
        files=[FileSchema.from_orm(f) for f in user_files],
        total=len(user_files),
        page=page,
        per_page=per_page,
        has_next=page * per_page < len(user_files),
        has_prev=page > 1,
    )


@router.get("/my-files/", response_model=FileListResponse)
async def get_my_files(
    page: int = Query(1, ge=1),
    per_page: int = Query(20, ge=1, le=100),
    current_user: Annotated[User, Depends(get_current_active_user)] = None,
    db: Annotated[AsyncSession, Depends(get_db)] = None,
) -> FileListResponse:
    """Get current user's files."""
    files, total = await file_service.get_user_files(
        user_id=current_user.id,
        page=page,
        per_page=per_page,
        db=db,
    )
    
    return FileListResponse(
        files=[FileSchema.from_orm(f) for f in files],
        total=total,
        page=page,
        per_page=per_page,
        has_next=page * per_page < total,
        has_prev=page > 1,
    )


@router.post("/cleanup", response_model=BaseResponse)
async def cleanup_expired_files(
    current_user: Annotated[User, Depends(get_current_active_user)] = None,
    db: Annotated[AsyncSession, Depends(get_db)] = None,
) -> BaseResponse:
    """Clean up expired files (admin only)."""
    # For now, allow any authenticated user to run cleanup
    # In production, this should be restricted to admin users
    
    deleted_count = await file_service.cleanup_expired_files(db)
    
    return BaseResponse(
        success=True,
        message=f"Cleaned up {deleted_count} expired files"
    )


@router.post("/scan/{file_uuid}", response_model=BaseResponse)
async def scan_file(
    file_uuid: UUID,
    current_user: Annotated[User, Depends(get_current_active_user)] = None,
    db: Annotated[AsyncSession, Depends(get_db)] = None,
) -> BaseResponse:
    """Re-scan a file for viruses."""
    file_record = await file_service.get_file(file_uuid, db)
    
    if not file_record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="File not found"
        )
    
    # Check ownership
    if file_record.uploaded_by != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied"
        )
    
    # Scan file
    scan_results = virus_scanner.scan_file(
        file_record.file_path,
        file_record.mime_type,
    )
    
    # Update file record with scan results
    file_record.is_virus_scanned = True
    file_record.is_safe = scan_results["is_safe"]
    file_record.virus_scan_result = str(scan_results)
    await db.commit()
    
    if scan_results["is_safe"]:
        return BaseResponse(
            success=True,
            message="File scan completed - file is safe"
        )
    else:
        return BaseResponse(
            success=False,
            message=f"File scan completed - file failed security check: {', '.join(scan_results['errors'])}"
        )
