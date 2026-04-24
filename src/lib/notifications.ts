import { requestForToken } from './firebase';
import { supabase } from './supabase';

/**
 * Requests push notification permissions from the user.
 * Returns true if granted or already granted, false otherwise.
 */
export const requestPermission = async (): Promise<boolean> => {
  if (!('Notification' in window)) {
    console.warn('This browser does not support desktop notification');
    return false;
  }

  if (Notification.permission === 'granted') {
    return true;
  }

  if (Notification.permission !== 'denied') {
    const permission = await Notification.requestPermission();
    return permission === 'granted';
  }

  return false;
};

/**
 * Retrieves the FCM token and saves it to the `push_tokens` table in Supabase 
 * for the currently authenticated user.
 */
export const subscribeUser = async (userId: string): Promise<void> => {
  try {
    const token = await requestForToken();
    
    if (token) {
      // Upsert the token to the database to ensure we don't spam duplicate tokens
      // But we mapped user_id so we do a simple insert, or check if it exists first.
      
      const { data: existingToken } = await supabase
        .from('push_tokens')
        .select('id')
        .eq('token', token)
        .eq('user_id', userId)
        .maybeSingle();

      if (!existingToken) {
        const { error } = await supabase
          .from('push_tokens')
          .insert({
            user_id: userId,
            token: token
          });
          
        if (error) {
          console.error("Failed to save push token to DB:", error);
        } else {
          console.log("Push token successfully bound to user!");
        }
      }
    }
  } catch (err) {
    console.error("Error subscribing user directly:", err);
  }
};

/**
 * Sends a local notification instantaneously for testing purposes.
 */
export const sendLocalNotification = (title: string, body: string): void => {
  if (Notification.permission === 'granted') {
    new Notification(title, {
      body: body,
      icon: '/vite.svg'
    });
  }
};
