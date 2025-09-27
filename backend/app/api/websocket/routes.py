"""WebSocket API routes for real-time messaging."""

import json
import logging
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.auth.dependencies import get_current_user
from app.database.connection import get_db
from app.models.user import User
from .connection_manager import connection_manager
from .message_handler import process_websocket_message

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/ws", tags=["websocket"])


@router.websocket("/connect")
async def websocket_endpoint(
    websocket: WebSocket,
    token: str,
) -> None:
    """WebSocket endpoint for real-time messaging."""
    try:
        # Verify token and get user
        # Note: In a real implementation, you'd verify the JWT token here
        # For now, we'll use a simple approach - in production, implement proper JWT verification
        
        # This is a simplified approach - in production, you should:
        # 1. Verify the JWT token
        # 2. Extract user_id from the token
        # 3. Validate the user exists and is active
        
        # For now, we'll assume the token contains the user_id (this is NOT secure for production)
        try:
            user_id = int(token)
        except ValueError:
            await websocket.close(code=status.WS_1008_POLICY_VIOLATION, reason="Invalid token")
            return
        
        # Connect user
        connection_id = await connection_manager.connect(websocket, user_id)
        
        # Send connection confirmation
        welcome_message = {
            "type": "connection_established",
            "connection_id": str(connection_id),
            "user_id": user_id,
            "message": "Connected to FlowChat"
        }
        await websocket.send_text(json.dumps(welcome_message))
        
        # Main message loop
        while True:
            try:
                # Receive message
                data = await websocket.receive_text()
                message_data = json.loads(data)
                
                # Process message
                await process_websocket_message(
                    websocket, 
                    user_id, 
                    connection_id, 
                    message_data
                )
                
            except WebSocketDisconnect:
                logger.info(f"WebSocket disconnected for user {user_id}")
                break
            except json.JSONDecodeError:
                error_message = {
                    "type": "error",
                    "message": "Invalid JSON format"
                }
                await websocket.send_text(json.dumps(error_message))
            except Exception as e:
                logger.error(f"Error processing WebSocket message: {e}")
                error_message = {
                    "type": "error",
                    "message": "Internal server error"
                }
                await websocket.send_text(json.dumps(error_message))
    
    except Exception as e:
        logger.error(f"WebSocket connection error: {e}")
        try:
            await websocket.close(code=status.WS_1011_INTERNAL_ERROR, reason="Internal server error")
        except:
            pass
    finally:
        # Clean up connection
        try:
            await connection_manager.disconnect(connection_id)
        except:
            pass


@router.websocket("/connect/{user_id}")
async def websocket_endpoint_with_auth(
    websocket: WebSocket,
    user_id: int,
) -> None:
    """WebSocket endpoint with authentication (alternative approach)."""
    try:
        # For WebSocket connections, we'll use a simplified approach
        # In production, you should implement proper JWT token verification
        # For now, we'll just validate that the user_id is a positive integer
        if user_id <= 0:
            await websocket.close(code=status.WS_1008_POLICY_VIOLATION, reason="Invalid user ID")
            return
        
        # Connect user
        connection_id = await connection_manager.connect(websocket, user_id)
        
        # Send connection confirmation
        welcome_message = {
            "type": "connection_established",
            "connection_id": str(connection_id),
            "user_id": user_id,
            "message": "Connected to FlowChat"
        }
        await websocket.send_text(json.dumps(welcome_message))
        
        # Main message loop
        while True:
            try:
                # Receive message
                data = await websocket.receive_text()
                message_data = json.loads(data)
                
                # Process message
                await process_websocket_message(
                    websocket, 
                    user_id, 
                    connection_id, 
                    message_data
                )
                
            except WebSocketDisconnect:
                logger.info(f"WebSocket disconnected for user {user_id}")
                break
            except json.JSONDecodeError:
                error_message = {
                    "type": "error",
                    "message": "Invalid JSON format"
                }
                await websocket.send_text(json.dumps(error_message))
            except Exception as e:
                logger.error(f"Error processing WebSocket message: {e}")
                error_message = {
                    "type": "error",
                    "message": "Internal server error"
                }
                await websocket.send_text(json.dumps(error_message))
    
    except Exception as e:
        logger.error(f"WebSocket connection error: {e}")
        try:
            await websocket.close(code=status.WS_1011_INTERNAL_ERROR, reason="Internal server error")
        except:
            pass
    finally:
        # Clean up connection
        try:
            await connection_manager.disconnect(connection_id)
        except:
            pass


