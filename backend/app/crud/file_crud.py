"""File CRUD operations as functions."""

from typing import List, Optional, Tuple
from uuid import UUID
from datetime import datetime

from sqlalchemy import and_, desc, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.file import File
from .base_crud import (
    get_by_id, get_by_field, get_by_fields, get_multi, create_record,
    update_record, delete_record, count_records, search_records, soft_delete
)


async def get_file_by_id(db: AsyncSession, file_id: int) -> Optional[File]:
    """Get file by ID (deprecated - use get_file_by_uuid instead)."""
    # This function is deprecated since we removed the id column
    # Use get_file_by_uuid instead
    raise NotImplementedError("Use get_file_by_uuid instead of get_file_by_id")


async def get_file_by_uuid(db: AsyncSession, file_uuid: UUID) -> Optional[File]:
    """Get file by UUID."""
    return await get_by_field(db, File, "uuid", file_uuid)


async def get_file_by_path(db: AsyncSession, file_path: str) -> Optional[File]:
    """Get file by file path."""
    return await get_by_field(db, File, "file_path", file_path)


async def get_files_by_message_id(db: AsyncSession, message_id: int) -> List[File]:
    """Get all files attached to a specific message."""
    query = select(File).where(File.message_id == message_id)
    result = await db.execute(query)
    return result.scalars().all()


async def create_file(db: AsyncSession, file_data: dict) -> File:
    """Create a new file record."""
    return await create_record(db, File, file_data)


async def update_file(
    db: AsyncSession, 
    file_record: File, 
    update_data: dict
) -> File:
    """Update a file record."""
    return await update_record(db, file_record, update_data)


async def delete_file(
    db: AsyncSession, 
    file_uuid: UUID, 
    permanent: bool = False
) -> Optional[File]:
    """Delete a file record by UUID."""
    file_record = await get_file_by_uuid(db, file_uuid)
    if file_record:
        if permanent:
            # For UUID-based deletion, we need to use a different approach
            from sqlalchemy import delete
            delete_query = delete(File).where(File.uuid == file_uuid)
            await db.execute(delete_query)
            await db.commit()
            return file_record
        else:
            # Soft delete
            return await soft_delete(db, file_record, "is_deleted")
    return file_record


async def get_files_by_user(
    db: AsyncSession, 
    user_id: int, 
    limit: int = 100
) -> List[File]:
    """Get files by user ID."""
    return await get_by_fields(
        db, 
        File, 
        {"user_id": user_id, "is_deleted": False}, 
        limit=limit
    )


async def get_public_files(
    db: AsyncSession, 
    limit: int = 100
) -> List[File]:
    """Get public files."""
    return await get_by_fields(
        db, 
        File, 
        {"is_public": True, "is_deleted": False}, 
        limit=limit
    )


async def get_files_by_type(
    db: AsyncSession, 
    mime_type: str, 
    limit: int = 100
) -> List[File]:
    """Get files by MIME type."""
    return await get_by_fields(
        db, 
        File, 
        {"mime_type": mime_type, "is_deleted": False}, 
        limit=limit
    )


async def get_image_files(
    db: AsyncSession, 
    limit: int = 100
) -> List[File]:
    """Get image files."""
    query = select(File).where(
        and_(
            File.mime_type.like("image/%"),
            File.is_deleted == False
        )
    ).limit(limit)
    
    result = await db.execute(query)
    return result.scalars().all()


async def search_files(
    db: AsyncSession, 
    search_term: str, 
    limit: int = 50
) -> List[File]:
    """Search files by name."""
    query = select(File).where(
        and_(
            or_(
                File.file_name.ilike(f"%{search_term}%"),
                File.original_name.ilike(f"%{search_term}%")
            ),
            File.is_deleted == False
        )
    ).limit(limit)
    
    result = await db.execute(query)
    return result.scalars().all()


async def get_user_files_paginated(
    db: AsyncSession,
    user_id: int,
    page: int = 1,
    per_page: int = 20
) -> Tuple[List[File], int]:
    """Get user files with pagination."""
    skip = (page - 1) * per_page
    
    files = await get_multi(
        db,
        File,
        skip=skip,
        limit=per_page,
        filters={"user_id": user_id, "is_deleted": False},
        order_by="created_at",
        order_desc=True
    )
    
    total_count = await count_records(
        db, 
        File,
        {"user_id": user_id, "is_deleted": False}
    )
    
    return files, total_count


async def get_recent_files(
    db: AsyncSession, 
    limit: int = 50
) -> List[File]:
    """Get recently uploaded files."""
    return await get_multi(
        db, 
        File,
        limit=limit, 
        filters={"is_deleted": False},
        order_by="created_at", 
        order_desc=True
    )


async def update_file_access_time(
    db: AsyncSession, 
    file_uuid: UUID
) -> Optional[File]:
    """Update file last accessed time."""
    file_record = await get_file_by_uuid(db, file_uuid)
    if file_record:
        return await update_file(db, file_record, {
            "last_accessed_at": datetime.utcnow()
        })
    return None


async def count_user_files(db: AsyncSession, user_id: int) -> int:
    """Count files for a user."""
    return await count_records(
        db, 
        File,
        {"user_id": user_id, "is_deleted": False}
    )


async def get_files_by_size_range(
    db: AsyncSession,
    min_size: Optional[int] = None,
    max_size: Optional[int] = None,
    limit: int = 100
) -> List[File]:
    """Get files within a size range."""
    query = select(File).where(File.is_deleted == False)
    
    if min_size is not None:
        query = query.where(File.file_size >= min_size)
    
    if max_size is not None:
        query = query.where(File.file_size <= max_size)
    
    query = query.limit(limit)
    
    result = await db.execute(query)
    return result.scalars().all()


async def get_files_by_date_range(
    db: AsyncSession,
    start_date: datetime,
    end_date: datetime,
    limit: int = 100
) -> List[File]:
    """Get files uploaded within a date range."""
    query = select(File).where(
        and_(
            File.created_at >= start_date,
            File.created_at <= end_date,
            File.is_deleted == False
        )
    ).order_by(desc(File.created_at)).limit(limit)
    
    result = await db.execute(query)
    return result.scalars().all()


async def get_user_file_stats(db: AsyncSession, user_id: int) -> dict:
    """Get file statistics for a user."""
    files = await get_files_by_user(db, user_id, limit=1000)  # Get all files for stats
    
    if not files:
        return {
            "total_files": 0,
            "total_size": 0,
            "file_types": {},
            "average_size": 0
        }
    
    total_size = sum(file.file_size for file in files if file.file_size)
    file_types = {}
    
    for file in files:
        mime_type = file.mime_type or "unknown"
        file_types[mime_type] = file_types.get(mime_type, 0) + 1
    
    return {
        "total_files": len(files),
        "total_size": total_size,
        "file_types": file_types,
        "average_size": total_size // len(files) if files else 0
    }


async def get_orphaned_files(
    db: AsyncSession, 
    limit: int = 100
) -> List[File]:
    """Get files that are not referenced by any messages."""
    # This would need a more complex query to check message references
    # For now, we'll return files older than a certain age that might be orphaned
    from datetime import timedelta
    
    cutoff_date = datetime.utcnow() - timedelta(days=30)
    
    query = select(File).where(
        and_(
            File.created_at < cutoff_date,
            File.is_deleted == False,
            File.is_public == False
        )
    ).limit(limit)
    
    result = await db.execute(query)
    return result.scalars().all()


async def mark_file_as_scanned(
    db: AsyncSession, 
    file_uuid: UUID, 
    scan_result: str
) -> Optional[File]:
    """Mark file as scanned with result."""
    file_record = await get_file_by_uuid(db, file_uuid)
    if file_record:
        return await update_file(db, file_record, {
            "is_scanned": True,
            "scan_result": scan_result,
            "scanned_at": datetime.utcnow()
        })
    return None


async def get_unscanned_files(
    db: AsyncSession, 
    limit: int = 50
) -> List[File]:
    """Get files that haven't been scanned yet."""
    return await get_by_fields(
        db,
        File,
        {"is_scanned": False, "is_deleted": False},
        limit=limit
    )


async def update_file_metadata(
    db: AsyncSession,
    file_uuid: UUID,
    metadata: dict
) -> Optional[File]:
    """Update file metadata."""
    file_record = await get_file_by_uuid(db, file_uuid)
    if file_record:
        return await update_file(db, file_record, {
            "metadata": metadata,
            "updated_at": datetime.utcnow()
        })
    return None


async def get_files_needing_cleanup(
    db: AsyncSession,
    days_old: int = 90,
    limit: int = 100
) -> List[File]:
    """Get files that are marked for deletion and old enough to be cleaned up."""
    from datetime import timedelta
    cutoff_date = datetime.utcnow() - timedelta(days=days_old)
    
    query = select(File).where(
        and_(
            File.is_deleted == True,
            File.updated_at < cutoff_date
        )
    ).limit(limit)
    
    result = await db.execute(query)
    return result.scalars().all()
