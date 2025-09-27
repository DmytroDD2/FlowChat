import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';

interface ChatContextType {
  selectedChatId: string | undefined;
  selectedReceiverId: number | undefined;
  setSelectedChat: (chatId: string, receiverId: number) => void;
  clearSelectedChat: () => void;
}

const ChatContext = createContext<ChatContextType | undefined>(undefined);

interface ChatProviderProps {
  children: ReactNode;
}

export const ChatProvider: React.FC<ChatProviderProps> = ({ children }) => {
  const [selectedChatId, setSelectedChatId] = useState<string | undefined>(() => {
    const stored = localStorage.getItem('selectedChatId');
    console.log('🏪 ChatProvider initializing - selectedChatId from localStorage:', stored);
    return stored || undefined;
  });
  const [selectedReceiverId, setSelectedReceiverId] = useState<number | undefined>(() => {
    const stored = localStorage.getItem('selectedReceiverId');
    const parsed = stored ? parseInt(stored) : undefined;
    console.log('🏪 ChatProvider initializing - selectedReceiverId from localStorage:', stored, 'parsed:', parsed);
    return parsed;
  });

  const setSelectedChat = useCallback((chatId: string, receiverId: number) => {
    console.log('🎯 ChatProvider setSelectedChat called:', { chatId, receiverId });
    setSelectedChatId(chatId);
    setSelectedReceiverId(receiverId);
    localStorage.setItem('selectedChatId', chatId);
    localStorage.setItem('selectedReceiverId', receiverId.toString());
    console.log('💾 ChatProvider state saved to localStorage:', { chatId, receiverId });
  }, []);

  const clearSelectedChat = useCallback(() => {
    setSelectedChatId(undefined);
    setSelectedReceiverId(undefined);
    localStorage.removeItem('selectedChatId');
    localStorage.removeItem('selectedReceiverId');
  }, []);

  const value: ChatContextType = {
    selectedChatId,
    selectedReceiverId,
    setSelectedChat,
    clearSelectedChat,
  };

  console.log('🔄 ChatProvider rendering with state:', { selectedChatId, selectedReceiverId });

  return (
    <ChatContext.Provider value={value}>
      {children}
    </ChatContext.Provider>
  );
};

export const useChatContext = () => {
  const context = useContext(ChatContext);
  if (!context) {
    throw new Error('useChatContext must be used within a ChatProvider');
  }
  return context;
};
