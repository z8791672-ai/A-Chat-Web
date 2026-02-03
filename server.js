const express = require('express');
const app = express();
const http = require('http').createServer(app);
const io = require('socket.io')(http);

app.use(express.static(__dirname));

// Хранилище для созданных комнат
const activeRooms = new Set();

app.get('/', (req, res) => {
    res.sendFile(__dirname + '/index.html');
});

io.on('connection', (socket) => {
    // Создание комнаты
    socket.on('create_room', () => {
        const roomId = Math.random().toString(36).substring(2, 8).toUpperCase();
        activeRooms.add(roomId); // Регистрируем комнату
        socket.emit('room_created', roomId);
        console.log(`Создана комната: ${roomId}`);
    });

    // Вход в комнату
    socket.on('join_room', ({ roomId, name }) => {
        const upperId = roomId.toUpperCase();
        
        // ПРОВЕРКА: существует ли такая комната
        if (!activeRooms.has(upperId)) {
            return socket.emit('error_message', 'Ошибка: Комнаты с таким ID не существует!');
        }

        const cleanName = name.trim().substring(0, 20);
        if (!cleanName) return;

        socket.join(upperId);
        socket.room = upperId;
        socket.userName = cleanName;

        io.to(upperId).emit('chat_message', { 
            user: 'Система', 
            text: `${cleanName} присоединился` 
        });
        socket.emit('success_join', upperId);
    });

    // Отправка сообщений
    socket.on('message', (text) => {
        if (socket.room && text.trim()) {
            const safeText = text.replace(/</g, "&lt;").replace(/>/g, "&gt;");
            io.to(socket.room).emit('chat_message', { 
                user: socket.userName, 
                text: safeText 
            });
        }
    });

    socket.on('disconnect', () => {
        if (socket.room) {
            io.to(socket.room).emit('chat_message', { 
                user: 'Система', 
                text: `${socket.userName} покинул чат` 
            });
            
            // Если в комнате никого не осталось — удаляем её из памяти
            const roomData = io.sockets.adapter.rooms.get(socket.room);
            if (!roomData || roomData.size === 0) {
                activeRooms.delete(socket.room);
            }
        }
    });
});

const PORT = process.env.PORT || 3000;
http.listen(PORT, '0.0.0.0', () => console.log('Server is live!'));