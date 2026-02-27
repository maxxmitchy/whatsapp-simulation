import { ChatState } from "../types";
import { v4 as uuidv4 } from 'uuid';

export const TEMPLATES: Record<string, ChatState> = {
  "Casual Catchup": {
    config: {
      personA: { name: "Alex", avatar: "AL", avatarColor: "#128C7E", voiceName: 'Zephyr' },
      personB: { name: "Jordan", avatar: "JO", avatarColor: "#34B7F1", voiceName: 'Kore' },
      background: "#E5DDD5",
      platform: 'whatsapp',
      ttsEnabled: true,
      wpm: 180,
      speedMultiplier: 1.5,
      bubbleOpacity: 0.9
    },
    messages: [
      { id: uuidv4(), sender: 'B', text: "Hey! You free for coffee today?", timestamp: "10:00", isRead: true, delayMs: 1000 },
      { id: uuidv4(), sender: 'A', text: "Hey Jordan! Yeah, I should be free around 3pm.", timestamp: "10:05", isRead: true, delayMs: 2000 },
      { id: uuidv4(), sender: 'B', text: "Perfect! See you at the usual spot? ☕️", timestamp: "10:06", isRead: true, delayMs: 1500 },
      { id: uuidv4(), sender: 'A', text: "Sounds good! See ya!", timestamp: "10:07", isRead: true, delayMs: 1000 }
    ]
  },
  "Work Discussion": {
    config: {
      personA: { name: "Sarah", avatar: "SA", avatarColor: "#075E54", voiceName: 'Kore' },
      personB: { name: "Mike", avatar: "MI", avatarColor: "#25D366", voiceName: 'Puck' },
      background: "#E5DDD5",
      platform: 'whatsapp',
      ttsEnabled: true,
      wpm: 180,
      speedMultiplier: 1.2,
      bubbleOpacity: 0.9
    },
    messages: [
      { id: uuidv4(), sender: 'A', text: "Hi Mike, did you get a chance to review the proposal?", timestamp: "09:15", isRead: true, delayMs: 1000 },
      { id: uuidv4(), sender: 'B', text: "Just finished it. Looks great, just a few minor tweaks needed.", timestamp: "09:45", isRead: true, delayMs: 3000 },
      { id: uuidv4(), sender: 'A', text: "Awesome. Can we hop on a quick call to discuss?", timestamp: "09:46", isRead: true, delayMs: 1500 },
      { id: uuidv4(), sender: 'B', text: "Sure, let's do 10:30.", timestamp: "09:48", isRead: true, delayMs: 2000 }
    ]
  }
};
