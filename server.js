const express = require('express');
const app = express();
const http = require('http').createServer(app);
const io = require('socket.io')(http);

app.use(express.static(__dirname));

const activeRooms = new Set();

app.get('/', (req, res) => {
    res.sendFile(__dirname + '/index.html');
});

io.on('connection', (socket) => {
    socket.on('join_room', ({ roomId, name, isCreating }) => {
        const upperId = roomId.toUpperCase();
        
        // Если пользователь создает комнату — добавляем её в список
        if (isCreating) {
            activeRooms.add(upperId);
        } else {
            // Если просто входит — проверяем, существует ли она
            if (!activeRooms.has(upperId)) {
                return socket.emit('error_message', 'Ошибка: Комнаты не существует!');
            }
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
            const roomData = io.sockets.adapter.rooms.get(socket.room);
            if (!roomData || roomData.size === 0) {
                activeRooms.delete(socket.room);
            }
        }
    });
});

const PORT = process.env.PORT || 3000;
http.listen(PORT, '0.0.0.0', () => console.log('Server is live!'));
