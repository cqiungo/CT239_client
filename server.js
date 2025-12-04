const express = require('express');
const { createServer } = require('node:http');
const { join } = require('node:path');
const { Server } = require('socket.io');
const cors = require('cors');
const e = require('express');
const gameState = require('./utils/randomGame');
const app = express();
const server = createServer(app);
app.use(cors())
require('dotenv').config()
const PORT = process.env.PORT || 3002
var rooms = []
const io = new Server(server,{
  cors:{
    origin: "*",
  }
});
io.on('connection', (socket) => {
  console.log("User connected:", socket.id);

  io.emit('roomList', rooms)
  socket.on('disconnect', () => {
    console.log('user disconnected');
  });
  // socket.on("playerJoin", (data)=>{
  //   const gamePlay = gameState() 
  //   io.to(data.roomId).emit('playerJoin',{...data, gameState: gamePlay})
  // })
  socket.on('makeMove', (data)=>{
    console.log('move made: ' + data);
    io.to(data.roomId).emit('Move', data)
  })
  socket.on('leaveRoom', (roomId) => {
    const index = rooms.findIndex(r => r.id === roomId.roomId);
    console.log("roomId",roomId)
    if (index !== -1) {
      const room = rooms[index];
      room.players = room.players.filter(p => p !== roomId.player);
      room.host= room.players[0]
      console.log(room)
      if(room.players.length ==0){
        rooms.splice(index, 1); // Xóa phòng nếu không còn người chơi
        io.emit('roomList', rooms);
        console.log(`Room ${roomId.roomId} deleted as it became empty.`);
        return;
      }
      room.isFull = false; // Cập nhật trạng thái phòng
      rooms[index] = room;
      socket.leave(roomId.roomId);
      io.emit('roomList', rooms);
      io.to(roomId.roomId).emit('playerLeft', room);
      console.log(`User ${roomId.player} left room ${roomId.roomId}`);
    }
  });
  
  socket.on('joinRoom', (roomData) => {
  const index = rooms.findIndex(r => r.id === roomData.roomId);
  if (index !== -1) {
    const room = rooms[index];
    
    if (!room.isFull && !room.players.includes(roomData.playerName)) {
      room.players.push(roomData.playerName);
    }else{
      socket.emit("roomFull")
    }
    room.players.forEach(p => room.scores[p] = 0);
    if (room.players.length >= 2) {
      room.isFull = true;
      // Chỉ sinh gameState lần đầu
      room.gameState = gameState(); // 🔥 sinh mảng ban đầu
    }

    rooms[index] = room;
    socket.join(roomData.roomId);

    io.emit('roomList', rooms);
    io.to(roomData.roomId).emit('playerJoined', room);
    console.log(`User ${roomData.playerName} joined room ${roomData.roomId}`);
  } else {
    socket.emit('roomNotFound', roomData);
  }
});
  socket.on('restart',(data)=>{
    const index = rooms.findIndex(r=>r.id === data.roomId)
    if(index != -1){
      const gameMap = gameState()
      io.to(data.roomId).emit('newGame',gameMap)
    }
  })
  socket.on("winnerMove", (data)=>{   
    const index = rooms.findIndex(r=>r.id === data.id)
    if(index != -1){
      console.log("Winner is: ",data.winner)
      let room=rooms[index]
      room.scores[data.winner]++;
      rooms[index]=room
      io.to(data.id).emit('updateScore',room)
    }
  })
  socket.on('getRooms', () =>{
    io.emit('roomList', rooms)
  })
  socket.on('getRoomById', (roomId) =>{
    const room = rooms.find(r => r.id === roomId);
    console.log('get room by id: ' + roomId);
    if(room){
      socket.emit('playerJoined', room)
    } else {
      socket.emit('roomNotFound', roomId);
    }
  })
  socket.on('createRoom', (r) =>{
    
    if(r.id){
      r.scores = {}
      console.log(r)
      r.players.forEach(p => {
        r.scores[p]=0
      });
      rooms.push(r);
      io.emit('roomList', rooms)
      socket.join(r.id);
    }
    
  })
});

app.get('/', (req, res) => {
  res.sendFile(join(__dirname, 'index.html'));
});

server.listen(PORT, () => {
  console.log('server running at '+`${PORT}`);
});