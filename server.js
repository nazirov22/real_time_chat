// A simple server implementation for real-time chat with channels
// Node + Express + Socket.IO

const express = require('express');
const app = express();
const http = require('http').createServer(app);
const io = require('socket.io')(http, { cors: { origin: "*" } });
const path = require('path');

const PORT = process.env.PORT || 3000;

// In-memory storage
// users: socketId -> { userId, name }
const users = new Map();
// channels: channelId -> { id, name, creatorUserId, participants: Set of socketIds }
const channels = new Map();

// Utility: collect a short list of channels for the client
function getChannelsOverview() {
    return Array.from(channels.values()).map(c => ({
        id: c.id,
        name: c.name,
        creatorUserId: c.creatorUserId,
        count: c.participants.size
    }));
}

app.use(express.static(path.join(__dirname, 'public')));

io.on('connection', socket => {
    console.log('socket connected', socket.id);

    // The client first sends event with 'register' с { userId, name }
    socket.on('register', ({ userId, name }) => {
        // userId: string/number, unique by requirement. If it is not passed, we generate
        if (!userId) userId = `user_${Math.random().toString(36).slice(2, 9)}`;
        users.set(socket.id, { userId: String(userId), name: name || 'Anonymous' });

        // We are sending a confirmation + a list of channels
        socket.emit('registered', { socketId: socket.id, userId });
        io.emit('channels_list', getChannelsOverview());
    });

    // Create a channel
    socket.on('create_channel', ({ channelName }) => {
        const u = users.get(socket.id);
        if (!u) return socket.emit('error_msg', 'Register first');
        const id = `ch_${Math.random().toString(36).slice(2, 9)}`;
        const channel = { id, name: channelName || 'Untitled', creatorUserId: u.userId, participants: new Set([socket.id]) };
        channels.set(id, channel);

        socket.join(id);
        // Update all clients
        io.emit('channels_list', getChannelsOverview());
        // Send the channel's data to the participants
        io.to(id).emit('channel_update', {
            id: channel.id,
            name: channel.name,
            creatorUserId: channel.creatorUserId,
            participants: Array.from(channel.participants).map(sid => ({ socketId: sid, ...(users.get(sid) || {}) }))
        });
    });

    // Connect to a channel
    socket.on('join_channel', ({ channelId }) => {
        const channel = channels.get(channelId);
        const u = users.get(socket.id);
        if (!u) return socket.emit('error_msg', 'Register first');
        if (!channel) return socket.emit('error_msg', 'Channel not found');

        channel.participants.add(socket.id);
        socket.join(channelId);

        // Update the channel list
        io.emit('channels_list', getChannelsOverview());

        // Inform channel participants about updates
        io.to(channelId).emit('channel_update', {
            id: channel.id,
            name: channel.name,
            creatorUserId: channel.creatorUserId,
            participants: Array.from(channel.participants).map(sid => ({ socketId: sid, ...(users.get(sid) || {}) }))
        });
    });

    // Leave the channel
    socket.on('leave_channel', ({ channelId }) => {
        const channel = channels.get(channelId);
        if (!channel) return;
        channel.participants.delete(socket.id);
        socket.leave(channelId);

        // if the channel is empty, delete it.
        if (channel.participants.size === 0) {
            channels.delete(channelId);
        }

        io.emit('channels_list', getChannelsOverview());
        if (channels.has(channelId)) {
            io.to(channelId).emit('channel_update', {
                id: channel.id,
                name: channel.name,
                creatorUserId: channel.creatorUserId,
                participants: Array.from(channel.participants).map(sid => ({ socketId: sid, ...(users.get(sid) || {}) }))
            });
        }
    });

    // Send a message to the channel
    socket.on('send_message', ({ channelId, text }) => {
        const u = users.get(socket.id) || { userId: 'unknown', name: 'Unknown' };
        const payload = {
            channelId,
            text: String(text),
            from: { socketId: socket.id, userId: u.userId, name: u.name },
            ts: Date.now()
        };
        io.to(channelId).emit('new_message', payload);
    });

    // The creator can remove the user from the channel.
    socket.on('remove_user', ({ channelId, targetSocketId }) => {
        const channel = channels.get(channelId);
        const requester = users.get(socket.id);
        if (!channel || !requester) return socket.emit('error_msg', 'Invalid request');
        if (channel.creatorUserId !== requester.userId) return socket.emit('error_msg', 'Only creator can remove users');

        if (channel.participants.has(targetSocketId)) {
            channel.participants.delete(targetSocketId);
            io.sockets.sockets.get(targetSocketId)?.leave(channelId);

            // notify the remote
            io.to(targetSocketId).emit('kicked', { channelId, reason: 'removed_by_creator' });

            // update the others
            io.to(channelId).emit('channel_update', {
                id: channel.id,
                name: channel.name,
                creatorUserId: channel.creatorUserId,
                participants: Array.from(channel.participants).map(sid => ({ socketId: sid, ...(users.get(sid) || {}) }))
            });
            io.emit('channels_list', getChannelsOverview());
        }
    });

    // User search by userId
    socket.on('search_user_by_id', ({ userId }) => {
        const found = [];
        for (const [sid, info] of users.entries()) {
            if (info.userId === String(userId)) {
                found.push({ socketId: sid, ...info });
            }
        }
        socket.emit('search_result', { userId, found });
    });

    socket.on('disconnect', () => {
        console.log('socket disconnect', socket.id);
        // delete from users
        users.delete(socket.id);
        // delete from all channels
        for (const [id, channel] of channels.entries()) {
            channel.participants.delete(socket.id);
            if (channel.participants.size === 0) channels.delete(id);
            else io.to(id).emit('channel_update', {
                id: channel.id,
                name: channel.name,
                creatorUserId: channel.creatorUserId,
                participants: Array.from(channel.participants).map(sid => ({ socketId: sid, ...(users.get(sid) || {}) }))
            });
        }
        io.emit('channels_list', getChannelsOverview());
    });
});

http.listen(PORT, () => console.log('Server listening on', PORT));