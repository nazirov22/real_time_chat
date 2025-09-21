# REAL TIME CHAT

— this is a web application for real-time communication. It allows you to create and connect to channels, see participants, search for users by ID and manage them.

## Features

- **General correspondence** in real time (WebSockets / Socket.IO )
- **Channels:** any user can create a channel — it will be immediately displayed to others.
- **List of participants** in each channel
- **User Search**
- **Removing users** from the channel by the creator
- **Nice UI** on Vue.js + CSS

## Project structure

```
real_time_chat/
    ├─ Dockerfile
    ├─ package.json
    ├─ server.js
    └─ public/
        ├─ index.html
        ├─ styles.css
        └─ app.js
```

## Technology

- **Backend:** Node.js, Express, Socket.IO
- **Frontend:** Vue.js (via CDN) + HTML + CSS
- **Docker** for easy deployment

## Installation and launch

1. **Clone the repository / unzip the ZIP**

    ```
     cd real_time_chat
    ```

2. **Install dependencies**

    ```
    npm install
    ```

3. **Start the server**

    ```
    npm start
    ```

By default, the server will be available on [http://localhost:3000](http://localhost:3000)

## Launch via Docker

    docker build -t real_time_chat .
    docker run -p 3000:3000 real_time_chat

## How to use

1. When you log in, you register (choose a name/ID).
2. Create a channel or select an existing one from the list.
3. Send messages — they will appear to all participants in real time.
4. The channel creator can delete users from it.
5. You can search for users by their `userId'.

*Freely use, modify and develop the project <3*  
© [nazirov22](https://t.me/nazirov22)
