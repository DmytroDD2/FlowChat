import { useContext } from 'react';
import { AuthContext } from '../store/authContext';

/**
 * Custom hook for authentication
 */
export const useAuth = () => {
  const context = useContext(AuthContext);
  
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }

  return context;
};

// Removed redundant exports - use useAuth() directly for better performance

// Removed redundant exports - access directly via useAuth().authState

// Form validation moved to utils/formValidation.ts for better separation of concerns

// ValidationRule type moved to utils/formValidation.ts

// Validation rules moved to utils/formValidation.ts
