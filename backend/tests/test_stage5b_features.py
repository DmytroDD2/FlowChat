"""Comprehensive tests for Stage 5B Backend User Features."""

import pytest
from datetime import datetime, timedelta
from unittest.mock import AsyncMock, patch
from typing import Dict, List, Any

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User
from app.schemas.user import UserResponse, UserUpdate
from app.schemas.base import PaginatedResponse
from app.services.user_discovery_service import UserDiscoveryService
from app.services.contact_service import ContactService, ContactStatus
from app.services.user_preferences_service import UserPreferencesService
from app.services.user_service import UserService


class TestUserDiscoveryService:
    """Test cases for user discovery functionality."""

    @pytest.fixture
    def discovery_service(self):
        """Create user discovery service instance."""
        return UserDiscoveryService()

    @pytest.fixture
    def mock_db(self):
        """Create mock database session."""
        return AsyncMock(spec=AsyncSession)

    @pytest.fixture
    def sample_users(self):
        """Create sample user data for testing."""
        return [
            User(
                id=1,
                email="user1@example.com",
                username="user1",
                first_name="John",
                last_name="Doe",
                is_active=True,
                is_verified=True,
                is_online=True,
                last_seen=datetime.utcnow()
            ),
            User(
                id=2,
                email="user2@example.com",
                username="user2",
                first_name="Jane",
                last_name="Smith",
                is_active=True,
                is_verified=False,
                is_online=False,
                last_seen=datetime.utcnow() - timedelta(hours=1)
            ),
            User(
                id=3,
                email="test@example.com",
                username="testuser",
                first_name="Test",
                last_name="User",
                is_active=True,
                is_verified=True,
                is_online=True,
                last_seen=datetime.utcnow()
            )
        ]

    @pytest.mark.asyncio
    async def test_find_users_by_email(self, discovery_service, mock_db, sample_users):
        """Test finding users by email address."""
        # Mock database query result
        mock_result = AsyncMock()
        mock_result.scalars.return_value.all.return_value = [sample_users[2]]  # test@example.com
        mock_db.execute.return_value = mock_result

        result = await discovery_service.find_users_by_email(
            db=mock_db,
            email="test@example.com",
            current_user_id=1,
            limit=10
        )

        assert len(result) == 1
        assert result[0].email == "test@example.com"
        assert result[0].username == "testuser"

    @pytest.mark.asyncio
    async def test_find_users_by_username(self, discovery_service, mock_db, sample_users):
        """Test finding users by username."""
        # Mock database query result
        mock_result = AsyncMock()
        mock_result.scalars.return_value.all.return_value = [sample_users[0]]  # user1
        mock_db.execute.return_value = mock_result

        result = await discovery_service.find_users_by_username(
            db=mock_db,
            username="user1",
            current_user_id=2,
            limit=10
        )

        assert len(result) == 1
        assert result[0].username == "user1"
        assert result[0].email == "user1@example.com"

    @pytest.mark.asyncio
    async def test_search_users_comprehensive(self, discovery_service, mock_db, sample_users):
        """Test comprehensive user search."""
        # Mock database queries
        mock_count_result = AsyncMock()
        mock_count_result.scalars.return_value.all.return_value = sample_users[:2]
        mock_db.execute.return_value = mock_count_result

        result = await discovery_service.search_users_comprehensive(
            db=mock_db,
            search_query="user",
            current_user_id=3,
            page=1,
            size=20
        )

        assert isinstance(result, PaginatedResponse)
        assert result.page == 1
        assert result.size == 20

    @pytest.mark.asyncio
    async def test_get_suggested_contacts(self, discovery_service, mock_db, sample_users):
        """Test getting suggested contacts."""
        # Mock database query result
        mock_result = AsyncMock()
        mock_result.scalars.return_value.all.return_value = sample_users[:2]
        mock_db.execute.return_value = mock_result

        result = await discovery_service.get_suggested_contacts(
            db=mock_db,
            current_user_id=3,
            limit=10
        )

        assert len(result) == 2
        assert all(user.is_active for user in result)

    @pytest.mark.asyncio
    async def test_check_user_availability(self, discovery_service, mock_db):
        """Test checking user availability."""
        # Mock user data
        user = User(
            id=1,
            email="test@example.com",
            username="testuser",
            is_active=True,
            is_online=True,
            last_seen=datetime.utcnow()
        )

        # Mock database get method
        discovery_service.get = AsyncMock(return_value=user)

        result = await discovery_service.check_user_availability(
            db=mock_db,
            user_id=1
        )

        assert result["available"] is True
        assert result["reason"] == "User is online"

    @pytest.mark.asyncio
    async def test_get_user_activity_status(self, discovery_service, mock_db):
        """Test getting user activity status."""
        # Mock user data
        user = User(
            id=1,
            email="test@example.com",
            username="testuser",
            is_online=True,
            is_active=True,
            is_verified=True,
            last_seen=datetime.utcnow()
        )

        # Mock database get method
        discovery_service.get = AsyncMock(return_value=user)

        result = await discovery_service.get_user_activity_status(
            db=mock_db,
            user_id=1
        )

        assert result["user_id"] == 1
        assert result["username"] == "testuser"
        assert result["is_online"] is True
        assert result["activity_level"] == "online"


class TestContactService:
    """Test cases for contact management functionality."""

    @pytest.fixture
    def contact_service(self):
        """Create contact service instance."""
        return ContactService()

    @pytest.fixture
    def mock_db(self):
        """Create mock database session."""
        return AsyncMock(spec=AsyncSession)

    @pytest.fixture
    def sample_users(self):
        """Create sample user data for testing."""
        return {
            "user1": User(id=1, email="user1@example.com", username="user1", is_active=True),
            "user2": User(id=2, email="user2@example.com", username="user2", is_active=True),
            "user3": User(id=3, email="user3@example.com", username="user3", is_active=False)
        }

    @pytest.mark.asyncio
    async def test_add_contact_success(self, contact_service, mock_db, sample_users):
        """Test successfully adding a contact."""
        # Mock database get methods
        contact_service.get = AsyncMock(side_effect=[sample_users["user1"], sample_users["user2"]])

        result = await contact_service.add_contact(
            db=mock_db,
            current_user_id=1,
            target_user_id=2
        )

        assert result["success"] is True
        assert "Contact added successfully" in result["message"]
        assert result["contact"].id == 2

    @pytest.mark.asyncio
    async def test_add_contact_user_not_found(self, contact_service, mock_db):
        """Test adding contact with non-existent user."""
        # Mock database get method to return None
        contact_service.get = AsyncMock(return_value=None)

        result = await contact_service.add_contact(
            db=mock_db,
            current_user_id=1,
            target_user_id=999
        )

        assert result["success"] is False
        assert "User not found" in result["message"]

    @pytest.mark.asyncio
    async def test_add_contact_inactive_user(self, contact_service, mock_db, sample_users):
        """Test adding inactive user as contact."""
        # Mock database get methods
        contact_service.get = AsyncMock(side_effect=[sample_users["user1"], sample_users["user3"]])

        result = await contact_service.add_contact(
            db=mock_db,
            current_user_id=1,
            target_user_id=3
        )

        assert result["success"] is False
        assert "Cannot add inactive user as contact" in result["message"]

    @pytest.mark.asyncio
    async def test_remove_contact_success(self, contact_service, mock_db):
        """Test successfully removing a contact."""
        # Pre-add contacts to the service
        contact_service.contact_relationships[1] = {2: ContactStatus.ACCEPTED}
        contact_service.contact_relationships[2] = {1: ContactStatus.ACCEPTED}

        result = await contact_service.remove_contact(
            db=mock_db,
            current_user_id=1,
            target_user_id=2
        )

        assert result["success"] is True
        assert "Contact removed successfully" in result["message"]

    @pytest.mark.asyncio
    async def test_block_user_success(self, contact_service, mock_db, sample_users):
        """Test successfully blocking a user."""
        # Mock database get methods
        contact_service.get = AsyncMock(side_effect=[sample_users["user1"], sample_users["user2"]])

        result = await contact_service.block_user(
            db=mock_db,
            current_user_id=1,
            target_user_id=2
        )

        assert result["success"] is True
        assert "User blocked successfully" in result["message"]
        assert 2 in contact_service.blocked_users[1]

    @pytest.mark.asyncio
    async def test_unblock_user_success(self, contact_service, mock_db):
        """Test successfully unblocking a user."""
        # Pre-add blocked user
        contact_service.blocked_users[1] = {2}
        contact_service.contact_relationships[1] = {2: ContactStatus.BLOCKED}

        result = await contact_service.unblock_user(
            db=mock_db,
            current_user_id=1,
            target_user_id=2
        )

        assert result["success"] is True
        assert "User unblocked successfully" in result["message"]
        assert 2 not in contact_service.blocked_users[1]

    @pytest.mark.asyncio
    async def test_get_contacts_pagination(self, contact_service, mock_db):
        """Test getting contacts with pagination."""
        # Pre-add contacts
        contact_service.contact_relationships[1] = {
            2: ContactStatus.ACCEPTED,
            3: ContactStatus.ACCEPTED,
            4: ContactStatus.ACCEPTED
        }

        # Mock database query
        mock_result = AsyncMock()
        mock_result.scalars.return_value.all.return_value = [
            User(id=2, email="user2@example.com", username="user2", is_active=True),
            User(id=3, email="user3@example.com", username="user3", is_active=True)
        ]
        mock_db.execute.return_value = mock_result

        result = await contact_service.get_contacts(
            db=mock_db,
            current_user_id=1,
            page=1,
            size=2
        )

        assert isinstance(result, PaginatedResponse)
        assert result.page == 1
        assert result.size == 2
        assert result.total == 3

    @pytest.mark.asyncio
    async def test_get_contact_status(self, contact_service, mock_db):
        """Test getting contact status between users."""
        # Pre-add contact relationship
        contact_service.contact_relationships[1] = {2: ContactStatus.ACCEPTED}

        result = await contact_service.get_contact_status(
            db=mock_db,
            current_user_id=1,
            target_user_id=2
        )

        assert result["is_contact"] is True
        assert result["is_blocked"] is False
        assert result["contact_status"] == "accepted"
        assert result["can_interact"] is True


class TestUserPreferencesService:
    """Test cases for user preferences functionality."""

    @pytest.fixture
    def preferences_service(self):
        """Create user preferences service instance."""
        return UserPreferencesService()

    @pytest.fixture
    def mock_db(self):
        """Create mock database session."""
        return AsyncMock(spec=AsyncSession)

    @pytest.fixture
    def sample_user(self):
        """Create sample user data for testing."""
        return User(
            id=1,
            email="test@example.com",
            username="testuser",
            is_active=True
        )

    @pytest.mark.asyncio
    async def test_get_user_preferences_default(self, preferences_service, mock_db):
        """Test getting default user preferences."""
        result = await preferences_service.get_user_preferences(
            db=mock_db,
            user_id=1
        )

        assert "notifications" in result
        assert "privacy" in result
        assert "appearance" in result
        assert "chat" in result
        assert "security" in result

        # Check default notification settings
        assert result["notifications"]["message_notifications"] is True
        assert result["notifications"]["email_notifications"] is True

        # Check default privacy settings
        assert result["privacy"]["profile_visibility"] == "contacts_only"
        assert result["privacy"]["email_visibility"] == "private"

        # Check default appearance settings
        assert result["appearance"]["theme"] == "auto"
        assert result["appearance"]["language"] == "en"

    @pytest.mark.asyncio
    async def test_update_user_preferences_success(self, preferences_service, mock_db, sample_user):
        """Test successfully updating user preferences."""
        # Mock database get method
        preferences_service.get = AsyncMock(return_value=sample_user)

        update_data = {
            "appearance": {
                "theme": "dark",
                "language": "es"
            },
            "notifications": {
                "message_notifications": False
            }
        }

        result = await preferences_service.update_user_preferences(
            db=mock_db,
            user_id=1,
            preferences=update_data
        )

        assert result["success"] is True
        assert "appearance" in result["updated_preferences"]
        assert "notifications" in result["updated_preferences"]

        # Verify preferences were updated
        user_prefs = preferences_service.user_preferences[1]
        assert user_prefs["appearance"]["theme"] == "dark"
        assert user_prefs["appearance"]["language"] == "es"
        assert user_prefs["notifications"]["message_notifications"] is False

    @pytest.mark.asyncio
    async def test_update_notification_preferences(self, preferences_service, mock_db):
        """Test updating notification preferences."""
        # Initialize default preferences
        await preferences_service.get_user_preferences(mock_db, 1)

        notification_prefs = {
            "message_notifications": False,
            "typing_notifications": False,
            "email_notifications": True
        }

        result = await preferences_service.update_notification_preferences(
            db=mock_db,
            user_id=1,
            notification_prefs=notification_prefs
        )

        assert result["success"] is True
        assert "message_notifications" in result["updated_notifications"]
        assert result["updated_notifications"]["message_notifications"] is False

    @pytest.mark.asyncio
    async def test_update_privacy_preferences(self, preferences_service, mock_db):
        """Test updating privacy preferences."""
        # Initialize default preferences
        await preferences_service.get_user_preferences(mock_db, 1)

        privacy_prefs = {
            "profile_visibility": "public",
            "last_seen_visibility": "contacts_only"
        }

        result = await preferences_service.update_privacy_preferences(
            db=mock_db,
            user_id=1,
            privacy_prefs=privacy_prefs
        )

        assert result["success"] is True
        assert "profile_visibility" in result["updated_privacy"]
        assert result["updated_privacy"]["profile_visibility"] == "public"

    @pytest.mark.asyncio
    async def test_update_appearance_preferences(self, preferences_service, mock_db):
        """Test updating appearance preferences."""
        # Initialize default preferences
        await preferences_service.get_user_preferences(mock_db, 1)

        appearance_prefs = {
            "theme": "dark",
            "font_size": "large",
            "compact_mode": True
        }

        result = await preferences_service.update_appearance_preferences(
            db=mock_db,
            user_id=1,
            appearance_prefs=appearance_prefs
        )

        assert result["success"] is True
        assert "theme" in result["updated_appearance"]
        assert result["updated_appearance"]["theme"] == "dark"

    @pytest.mark.asyncio
    async def test_reset_user_preferences(self, preferences_service, mock_db, sample_user):
        """Test resetting user preferences to defaults."""
        # Mock database get method
        preferences_service.get = AsyncMock(return_value=sample_user)

        # Set some custom preferences first
        preferences_service.user_preferences[1] = {
            "appearance": {"theme": "dark", "language": "es"},
            "notifications": {"message_notifications": False}
        }

        result = await preferences_service.reset_user_preferences(
            db=mock_db,
            user_id=1
        )

        assert result["success"] is True
        assert "Preferences reset to defaults" in result["message"]

        # Verify preferences were reset
        user_prefs = preferences_service.user_preferences[1]
        assert user_prefs["appearance"]["theme"] == "auto"  # Default value
        assert user_prefs["appearance"]["language"] == "en"  # Default value
        assert user_prefs["notifications"]["message_notifications"] is True  # Default value

    @pytest.mark.asyncio
    async def test_export_user_preferences(self, preferences_service, mock_db):
        """Test exporting user preferences."""
        # Initialize default preferences
        await preferences_service.get_user_preferences(mock_db, 1)

        result = await preferences_service.export_user_preferences(
            db=mock_db,
            user_id=1
        )

        assert "user_id" in result
        assert "exported_at" in result
        assert "preferences" in result
        assert "version" in result
        assert result["user_id"] == 1
        assert result["version"] == "1.0"

    @pytest.mark.asyncio
    async def test_get_preferences_summary(self, preferences_service, mock_db):
        """Test getting preferences summary."""
        # Initialize default preferences
        await preferences_service.get_user_preferences(mock_db, 1)

        result = await preferences_service.get_preferences_summary(
            db=mock_db,
            user_id=1
        )

        assert "user_id" in result
        assert "notifications_enabled" in result
        assert "privacy_level" in result
        assert "theme" in result
        assert "language" in result
        assert "two_factor_enabled" in result
        assert result["user_id"] == 1
        assert result["theme"] == "auto"
        assert result["language"] == "en"


class TestUserServiceEnhancements:
    """Test cases for enhanced user service functionality."""

    @pytest.fixture
    def user_service(self):
        """Create user service instance."""
        return UserService()

    @pytest.fixture
    def mock_db(self):
        """Create mock database session."""
        return AsyncMock(spec=AsyncSession)

    @pytest.fixture
    def sample_user(self):
        """Create sample user data for testing."""
        return User(
            id=1,
            email="test@example.com",
            username="testuser",
            first_name="Test",
            last_name="User",
            is_active=True,
            is_verified=True,
            is_online=True,
            last_seen=datetime.utcnow(),
            created_at=datetime.utcnow() - timedelta(days=7),
            updated_at=datetime.utcnow()
        )

    @pytest.mark.asyncio
    async def test_update_user_online_status(self, user_service, mock_db, sample_user):
        """Test updating user online status."""
        # Mock database get method
        user_service.get = AsyncMock(return_value=sample_user)

        result = await user_service.update_user_online_status(
            db=mock_db,
            user_id=1,
            is_online=False
        )

        assert result is not None
        assert result.is_online is False
        mock_db.commit.assert_called_once()
        mock_db.refresh.assert_called_once()

    @pytest.mark.asyncio
    async def test_update_last_seen(self, user_service, mock_db, sample_user):
        """Test updating user last seen timestamp."""
        # Mock database get method
        user_service.get = AsyncMock(return_value=sample_user)

        result = await user_service.update_last_seen(
            db=mock_db,
            user_id=1
        )

        assert result is not None
        assert result.last_seen is not None
        mock_db.commit.assert_called_once()
        mock_db.refresh.assert_called_once()

    @pytest.mark.asyncio
    async def test_get_user_status_summary(self, user_service, mock_db, sample_user):
        """Test getting user status summary."""
        # Mock database get method
        user_service.get = AsyncMock(return_value=sample_user)

        result = await user_service.get_user_status_summary(
            db=mock_db,
            user_id=1
        )

        assert "user_id" in result
        assert "username" in result
        assert "is_online" in result
        assert "is_active" in result
        assert "is_verified" in result
        assert "activity_level" in result
        assert "account_status" in result
        assert result["user_id"] == 1
        assert result["username"] == "testuser"
        assert result["activity_level"] == "online"

    @pytest.mark.asyncio
    async def test_get_users_by_status_online(self, user_service, mock_db):
        """Test getting users filtered by online status."""
        # Mock database queries
        mock_count_result = AsyncMock()
        mock_count_result.scalars.return_value.all.return_value = [
            User(id=1, email="user1@example.com", username="user1", is_active=True, is_online=True),
            User(id=2, email="user2@example.com", username="user2", is_active=True, is_online=True)
        ]
        mock_db.execute.return_value = mock_count_result

        result = await user_service.get_users_by_status(
            db=mock_db,
            status_filter="online",
            page=1,
            size=10
        )

        assert isinstance(result, PaginatedResponse)
        assert result.page == 1
        assert result.size == 10

    @pytest.mark.asyncio
    async def test_get_user_activity_timeline(self, user_service, mock_db, sample_user):
        """Test getting user activity timeline."""
        # Mock database get method
        user_service.get = AsyncMock(return_value=sample_user)

        result = await user_service.get_user_activity_timeline(
            db=mock_db,
            user_id=1,
            days=7
        )

        assert isinstance(result, list)
        assert len(result) > 0
        
        # Check timeline structure
        for event in result:
            assert "type" in event
            assert "timestamp" in event
            assert "description" in event

        # Should include account creation
        event_types = [event["type"] for event in result]
        assert "account_created" in event_types


class TestIntegrationScenarios:
    """Integration test scenarios for Stage 5B features."""

    @pytest.fixture
    def services(self):
        """Create all service instances."""
        return {
            "discovery": UserDiscoveryService(),
            "contact": ContactService(),
            "preferences": UserPreferencesService(),
            "user": UserService()
        }

    @pytest.fixture
    def mock_db(self):
        """Create mock database session."""
        return AsyncMock(spec=AsyncSession)

    @pytest.mark.asyncio
    async def test_user_discovery_and_contact_workflow(self, services, mock_db):
        """Test complete workflow of discovering and adding contacts."""
        # Setup sample users
        user1 = User(id=1, email="user1@example.com", username="user1", is_active=True, is_verified=True)
        user2 = User(id=2, email="user2@example.com", username="user2", is_active=True, is_verified=True)

        # Mock discovery service methods
        services["discovery"].get = AsyncMock(side_effect=[user1, user2])
        services["contact"].get = AsyncMock(side_effect=[user1, user2])

        # Step 1: Discover users
        mock_result = AsyncMock()
        mock_result.scalars.return_value.all.return_value = [user2]
        mock_db.execute.return_value = mock_result

        discovered_users = await services["discovery"].find_users_by_email(
            db=mock_db,
            email="user2@example.com",
            current_user_id=1,
            limit=10
        )

        assert len(discovered_users) == 1
        assert discovered_users[0].id == 2

        # Step 2: Add as contact
        contact_result = await services["contact"].add_contact(
            db=mock_db,
            current_user_id=1,
            target_user_id=2
        )

        assert contact_result["success"] is True

        # Step 3: Verify contact relationship
        status_result = await services["contact"].get_contact_status(
            db=mock_db,
            current_user_id=1,
            target_user_id=2
        )

        assert status_result["is_contact"] is True
        assert status_result["can_interact"] is True

    @pytest.mark.asyncio
    async def test_user_preferences_and_privacy_workflow(self, services, mock_db):
        """Test workflow of setting preferences and privacy settings."""
        user = User(id=1, email="test@example.com", username="testuser", is_active=True)
        services["preferences"].get = AsyncMock(return_value=user)

        # Step 1: Set privacy preferences
        privacy_prefs = {
            "profile_visibility": "private",
            "email_visibility": "private",
            "last_seen_visibility": "contacts_only"
        }

        privacy_result = await services["preferences"].update_privacy_preferences(
            db=mock_db,
            user_id=1,
            privacy_prefs=privacy_prefs
        )

        assert privacy_result["success"] is True

        # Step 2: Set appearance preferences
        appearance_prefs = {
            "theme": "dark",
            "language": "es",
            "compact_mode": True
        }

        appearance_result = await services["preferences"].update_appearance_preferences(
            db=mock_db,
            user_id=1,
            appearance_prefs=appearance_prefs
        )

        assert appearance_result["success"] is True

        # Step 3: Get preferences summary
        summary = await services["preferences"].get_preferences_summary(
            db=mock_db,
            user_id=1
        )

        assert summary["user_id"] == 1
        assert summary["privacy_level"] == "private"
        assert summary["theme"] == "dark"
        assert summary["language"] == "es"

    @pytest.mark.asyncio
    async def test_user_status_and_activity_workflow(self, services, mock_db):
        """Test workflow of status updates and activity tracking."""
        user = User(
            id=1,
            email="test@example.com",
            username="testuser",
            is_active=True,
            is_online=True,
            last_seen=datetime.utcnow(),
            created_at=datetime.utcnow() - timedelta(days=7)
        )
        services["user"].get = AsyncMock(return_value=user)

        # Step 1: Update online status
        status_result = await services["user"].update_user_online_status(
            db=mock_db,
            user_id=1,
            is_online=False
        )

        assert status_result is not None
        assert status_result.is_online is False

        # Step 2: Get status summary
        summary = await services["user"].get_user_status_summary(
            db=mock_db,
            user_id=1
        )

        assert summary["user_id"] == 1
        assert summary["is_online"] is False
        assert "activity_level" in summary
        assert "account_status" in summary

        # Step 3: Get activity timeline
        timeline = await services["user"].get_user_activity_timeline(
            db=mock_db,
            user_id=1,
            days=7
        )

        assert isinstance(timeline, list)
        assert len(timeline) > 0
