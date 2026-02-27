import { useState, useCallback } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { ChatState, Message, Person, ChatConfig } from '../types';
import { TEMPLATES } from './templates';

const INITIAL_STATE: ChatState = {
  config: {
    personA: { name: "Person A", avatar: "A", avatarColor: "#128C7E", voiceName: 'Zephyr' },
    personB: { name: "Person B", avatar: "B", avatarColor: "#34B7F1", voiceName: 'Kore' },
    background: "#E5DDD5",
    platform: 'whatsapp',
    wpm: 180,
    speedMultiplier: 1,
    soundEnabled: true,
    ttsEnabled: true,
    bubbleOpacity: 0.9,
    isBackgroundVideoActive: false,
    backgroundVideo: 'https://assets.mixkit.co/videos/preview/mixkit-pills-and-medicine-on-a-table-42651-large.mp4' // Default medical video
  },
  messages: []
};

export function useChat() {
  const [state, setState] = useState<ChatState>(INITIAL_STATE);

  const addMessage = useCallback((message: Omit<Message, 'id'>) => {
    setState(prev => ({
      ...prev,
      messages: [...prev.messages, { ...message, id: uuidv4() }]
    }));
  }, []);

  const removeMessage = useCallback((id: string) => {
    setState(prev => ({
      ...prev,
      messages: prev.messages.filter(m => m.id !== id)
    }));
  }, []);

  const updateMessage = useCallback((id: string, updates: Partial<Message>) => {
    setState(prev => ({
      ...prev,
      messages: prev.messages.map(m => m.id === id ? { ...m, ...updates } : m)
    }));
  }, []);

  const clearMessages = useCallback(() => {
    setState(prev => ({ ...prev, messages: [] }));
  }, []);

  const updateConfig = useCallback((config: Partial<ChatConfig>) => {
    setState(prev => ({
      ...prev,
      config: { ...prev.config, ...config }
    }));
  }, []);

  const updatePerson = useCallback((key: 'personA' | 'personB', person: Partial<Person>) => {
    setState(prev => ({
      ...prev,
      config: {
        ...prev.config,
        [key]: { ...prev.config[key], ...person }
      }
    }));
  }, []);

  const loadTemplate = useCallback((templateName: string) => {
    const template = TEMPLATES[templateName];
    if (template) {
      setState(template);
    }
  }, []);

  const setFullState = useCallback((newState: ChatState) => {
    setState(newState);
  }, []);

  const importChat = useCallback((json: string) => {
    try {
      const parsed = JSON.parse(json) as ChatState;
      if (parsed.config && Array.isArray(parsed.messages)) {
        setState(parsed);
      }
    } catch (e) {
      console.error("Failed to import chat", e);
    }
  }, []);

  const exportChat = useCallback(() => {
    return JSON.stringify(state, null, 2);
  }, [state]);

  return {
    state,
    addMessage,
    removeMessage,
    updateMessage,
    clearMessages,
    updateConfig,
    updatePerson,
    loadTemplate,
    setFullState,
    importChat,
    exportChat
  };
}
