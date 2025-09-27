"""Generic CRUD operations as functions."""

from typing import Any, Dict, List, Optional, Type, TypeVar, Union

from sqlalchemy import and_, or_, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.database.base import Base

ModelType = TypeVar("ModelType", bound=Base)


async def get_by_id(
    db: AsyncSession, 
    model: Type[ModelType], 
    record_id: Any
) -> Optional[ModelType]:
    """Get a single record by ID."""
    result = await db.execute(select(model).where(model.id == record_id))
    return result.scalar_one_or_none()


async def get_by_field(
    db: AsyncSession,
    model: Type[ModelType],
    field: str,
    value: Any
) -> Optional[ModelType]:
    """Get a record by a specific field value."""
    if not hasattr(model, field):
        raise ValueError(f"Field '{field}' does not exist on {model.__name__}")
    
    query = select(model).where(getattr(model, field) == value)
    result = await db.execute(query)
    return result.scalar_one_or_none()


async def get_by_fields(
    db: AsyncSession,
    model: Type[ModelType],
    filters: Dict[str, Any],
    limit: Optional[int] = None
) -> List[ModelType]:
    """Get records by multiple field values."""
    query = select(model)
    
    conditions = []
    for field, value in filters.items():
        if hasattr(model, field):
            if isinstance(value, list):
                conditions.append(getattr(model, field).in_(value))
            else:
                conditions.append(getattr(model, field) == value)
    
    if conditions:
        query = query.where(and_(*conditions))
    
    if limit:
        query = query.limit(limit)
    
    result = await db.execute(query)
    return result.scalars().all()


async def get_multi(
    db: AsyncSession,
    model: Type[ModelType],
    *,
    skip: int = 0,
    limit: int = 100,
    filters: Optional[Dict[str, Any]] = None,
    order_by: Optional[str] = None,
    order_desc: bool = False
) -> List[ModelType]:
    """Get multiple records with pagination and filtering."""
    query = select(model)
    
    # Apply filters
    if filters:
        conditions = []
        for field, value in filters.items():
            if hasattr(model, field):
                if isinstance(value, list):
                    conditions.append(getattr(model, field).in_(value))
                else:
                    conditions.append(getattr(model, field) == value)
        
        if conditions:
            query = query.where(and_(*conditions))
    
    # Apply ordering
    if order_by and hasattr(model, order_by):
        order_column = getattr(model, order_by)
        if order_desc:
            query = query.order_by(order_column.desc())
        else:
            query = query.order_by(order_column)
    
    # Apply pagination
    query = query.offset(skip).limit(limit)
    
    result = await db.execute(query)
    return result.scalars().all()


async def create_record(
    db: AsyncSession, 
    model: Type[ModelType], 
    data: Dict[str, Any]
) -> ModelType:
    """Create a new record."""
    db_obj = model(**data)
    db.add(db_obj)
    await db.commit()
    await db.refresh(db_obj)
    return db_obj


async def update_record(
    db: AsyncSession,
    db_obj: ModelType,
    update_data: Union[Dict[str, Any], Any]
) -> ModelType:
    """Update an existing record."""
    if isinstance(update_data, dict):
        data = update_data
    else:
        data = update_data.dict(exclude_unset=True)
    
    for field, value in data.items():
        if hasattr(db_obj, field):
            setattr(db_obj, field, value)
    
    await db.commit()
    await db.refresh(db_obj)
    return db_obj


async def delete_record(
    db: AsyncSession, 
    model: Type[ModelType], 
    record_id: Any
) -> Optional[ModelType]:
    """Delete a record by ID."""
    obj = await get_by_id(db, model, record_id)
    if obj:
        await db.delete(obj)
        await db.commit()
    return obj


async def count_records(
    db: AsyncSession,
    model: Type[ModelType],
    filters: Optional[Dict[str, Any]] = None
) -> int:
    """Count records with optional filtering."""
    query = select(func.count(model.id))
    
    if filters:
        conditions = []
        for field, value in filters.items():
            if hasattr(model, field):
                if isinstance(value, list):
                    conditions.append(getattr(model, field).in_(value))
                else:
                    conditions.append(getattr(model, field) == value)
        
        if conditions:
            query = query.where(and_(*conditions))
    
    result = await db.execute(query)
    return result.scalar() or 0


async def exists_by_id(
    db: AsyncSession, 
    model: Type[ModelType], 
    record_id: Any
) -> bool:
    """Check if a record exists by ID."""
    obj = await get_by_id(db, model, record_id)
    return obj is not None


async def search_records(
    db: AsyncSession,
    model: Type[ModelType],
    search_term: str,
    search_fields: List[str],
    skip: int = 0,
    limit: int = 100
) -> List[ModelType]:
    """Search records across multiple fields."""
    query = select(model)
    
    search_conditions = []
    for field in search_fields:
        if hasattr(model, field):
            search_conditions.append(
                getattr(model, field).ilike(f"%{search_term}%")
            )
    
    if search_conditions:
        query = query.where(or_(*search_conditions))
    
    query = query.offset(skip).limit(limit)
    
    result = await db.execute(query)
    return result.scalars().all()


async def bulk_create(
    db: AsyncSession,
    model: Type[ModelType],
    data_list: List[Dict[str, Any]]
) -> List[ModelType]:
    """Create multiple records in bulk."""
    db_objects = [model(**data) for data in data_list]
    db.add_all(db_objects)
    await db.commit()
    
    for obj in db_objects:
        await db.refresh(obj)
    
    return db_objects


async def bulk_update(
    db: AsyncSession,
    model: Type[ModelType],
    updates: List[Dict[str, Any]]
) -> List[ModelType]:
    """Update multiple records in bulk.
    
    Each update dict should contain 'id' and the fields to update.
    """
    updated_objects = []
    
    for update_data in updates:
        record_id = update_data.pop('id')
        obj = await get_by_id(db, model, record_id)
        if obj:
            for field, value in update_data.items():
                if hasattr(obj, field):
                    setattr(obj, field, value)
            updated_objects.append(obj)
    
    await db.commit()
    
    for obj in updated_objects:
        await db.refresh(obj)
    
    return updated_objects


async def soft_delete(
    db: AsyncSession,
    db_obj: ModelType,
    deleted_field: str = "is_deleted"
) -> ModelType:
    """Soft delete a record by setting a deleted flag."""
    if hasattr(db_obj, deleted_field):
        setattr(db_obj, deleted_field, True)
        await db.commit()
        await db.refresh(db_obj)
    return db_obj


async def get_with_relations(
    db: AsyncSession,
    model: Type[ModelType],
    record_id: Any,
    relations: List[str]
) -> Optional[ModelType]:
    """Get a record with its relations loaded."""
    query = select(model).where(model.id == record_id)
    
    # Add selectinload for each relation
    for relation in relations:
        if hasattr(model, relation):
            query = query.options(selectinload(getattr(model, relation)))
    
    result = await db.execute(query)
    return result.scalar_one_or_none()
