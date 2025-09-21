// frontend on Vue 3 + Socket.IO
const { createApp, ref, reactive, computed, onMounted } = Vue;

createApp({
  setup() {
    const socket = io();

    const me = reactive({ socketId: null, userId: null, name: '' });

    const channels = ref([]);
    const activeChannel = ref(null);
    const channelData = reactive({ participants: [], id: null, name: null, creatorUserId: null });
    const messages = ref([]);

    const newChannelName = ref('');
    const messageText = ref('');
    const searchId = ref('');
    const searchResult = ref([]);

    // registration: we ask the user for the name and userId
    function register() {
      const name = me.name || `User_${Math.random().toString(36).slice(2, 6)}`;
      // we suggest manually entering the userId or generating
      const userId = prompt('Enter your ID (you can leave it blank for auto-generation):') || null;
      socket.emit('register', { userId, name });
    }

    socket.on('registered', ({ socketId, userId }) => {
      me.socketId = socketId; me.userId = userId;
    });

    socket.on('channels_list', list => { channels.value = list; });

    socket.on('channel_update', data => {
      // if the active channel has been updated, apply
      if (activeChannel.value === data.id) {
        channelData.id = data.id; channelData.name = data.name; channelData.creatorUserId = data.creatorUserId;
        channelData.participants = data.participants;
      }
    });

    socket.on('new_message', msg => {
      if (msg.channelId === activeChannel.value) messages.value.push(msg);
    });

    socket.on('kicked', ({ channelId }) => {
      if (activeChannel.value === channelId) {
        alert('You have been removed from the channel');
        leaveChannel(channelId);
      }
    });

    socket.on('search_result', ({ userId, found }) => { searchResult.value = found; });

    // create a channel
    function createChannel() {
      if (!newChannelName.value.trim()) return alert('Enter the channel name');
      socket.emit('create_channel', { channelName: newChannelName.value.trim() });
      newChannelName.value = '';
    }

    function joinChannel(id) {
      socket.emit('join_channel', { channelId: id });
      activeChannel.value = id; messages.value = []; // clearing the history (demo)
      // the participants' request will be sent via 'channel_update'
    }

    function leaveChannel(id) {
      socket.emit('leave_channel', { channelId: id });
      if (activeChannel.value === id) {
        activeChannel.value = null; channelData.participants = []; channelData.id = null; channelData.name = null;
      }
    }

    function sendMessage() {
      if (!messageText.value.trim() || !activeChannel.value) return;
      socket.emit('send_message', { channelId: activeChannel.value, text: messageText.value });
      messageText.value = '';
    }

    function removeUserFromChannel(targetSocketId) {
      if (!channelData.id) return;
      socket.emit('remove_user', { channelId: channelData.id, targetSocketId });
    }

    function searchUser() {
      if (!searchId.value.trim()) return;
      socket.emit('search_user_by_id', { userId: searchId.value.trim() });
    }

    // When we select a channel in the list, we request connection and data
    function selectChannel(ch) {
      activeChannel.value = ch.id;
      socket.emit('join_channel', { channelId: ch.id });
    }

    onMounted(() => {
      // if you are not registered, we register automatically (you can change it)
      if (!me.userId) register();
    });

    const amICreator = computed(() => channelData.creatorUserId === me.userId);

    return {
      me, channels, activeChannel, channelData, messages, newChannelName, messageText,
      createChannel, joinChannel, leaveChannel, sendMessage, removeUserFromChannel,
      searchId, searchUser, searchResult, selectChannel, amICreator
    };
  },
  template: `
  <div>
    <div class="header">
      <h1>Real-time Chat</h1>
      <div class="small">Ваш ID: <strong>{{ me.userId || '—' }}</strong> — Socket: {{ me.socketId }}</div>
    </div>

    <div class="container">
      <div class="panel channel-list">
        <div class="controls">
          <input class="input" v-model="newChannelName" placeholder="Новое название канала" />
          <button class="btn" @click="createChannel">Создать</button>
        </div>

        <div style="margin-bottom:8px" class="search-box">
          <input class="input" v-model="searchId" placeholder="Поиск пользователей по userId" />
          <button class="btn" @click="searchUser">Поиск</button>
        </div>

        <div v-if="searchResult.length" style="margin-bottom:8px">
          <div class="small">Результаты поиска:</div>
          <div v-for="u in searchResult" :key="u.socketId">{{ u.userId }} — {{ u.name }} — socket: {{ u.socketId }}</div>
        </div>

        <div class="small" style="margin-bottom:6px">Каналы:</div>
        <div v-for="ch in channels" :key="ch.id" class="channel" :class="{active: activeChannel===ch.id}" @click="selectChannel(ch)">
          <div><strong>{{ ch.name }}</strong></div>
          <div class="small">Участников: {{ ch.count }} — creator: {{ ch.creatorUserId }}</div>
        </div>
      </div>

      <div class="panel chat">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
          <div><strong v-if="channelData.name">{{ channelData.name }}</strong><span v-else class="small">Выберите канал</span></div>
          <div>
            <button class="btn" v-if="channelData.id" @click="leaveChannel(channelData.id)">Покинуть</button>
          </div>
        </div>

        <div class="messages" style="border:1px dashed #eef6ff;border-radius:8px;padding:8px">
          <div v-if="messages.length===0" class="small">Нет сообщений</div>
          <div v-for="m in messages" :key="m.ts + m.from.socketId" class="message">
            <div class="meta">{{ new Date(m.ts).toLocaleTimeString() }} — <strong>{{ m.from.name }}</strong> ({{ m.from.userId }})</div>
            <div>{{ m.text }}</div>
          </div>
        </div>

        <div class="footer">
          <input class="input" v-model="messageText" :placeholder="channelData.id ? 'Написать сообщение' : 'Сначала войдите в канал'" @keyup.enter="sendMessage" />
          <button class="btn" @click="sendMessage">Отправить</button>
        </div>

        <div class="participants">
          <div class="small">Участники:</div>
          <div v-for="p in channelData.participants" :key="p.socketId" style="display:flex;align-items:center;gap:8px;margin-top:6px">
            <div>{{ p.name }} — {{ p.userId }} <span class="small">(socket: {{ p.socketId }})</span></div>
            <button v-if="amICreator && p.socketId!==me.socketId" class="btn kick-btn" @click="removeUserFromChannel(p.socketId)">Удалить</button>
          </div>
        </div>
      </div>
    </div>
  </div>
  `
}).mount('#app');
