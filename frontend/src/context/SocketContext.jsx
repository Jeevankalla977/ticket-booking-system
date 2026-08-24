import React, { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';

const SocketContext = createContext(null);

export const SocketProvider = ({ children }) => {
  const [socket, setSocket] = useState(null);

  useEffect(() => {
    // Connect to server (proxied in vite or direct in prod)
    const socketServerUrl = import.meta.env.VITE_SOCKET_URL || window.location.origin;
    const newSocket = io(socketServerUrl, {
      transports: ['websocket', 'polling'],
    });

    setSocket(newSocket);

    newSocket.on('connect', () => {
      console.log('Socket.IO connected:', newSocket.id);
    });

    return () => {
      newSocket.disconnect();
    };
  }, []);

  const joinEvent = (eventId) => {
    if (socket && eventId) {
      socket.emit('joinEvent', eventId);
    }
  };

  const leaveEvent = (eventId) => {
    if (socket && eventId) {
      socket.emit('leaveEvent', eventId);
    }
  };

  return (
    <SocketContext.Provider value={{ socket, joinEvent, leaveEvent }}>
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return context;
};
