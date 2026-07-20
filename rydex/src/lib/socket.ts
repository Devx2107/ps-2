import { io, Socket } from "socket.io-client"

let socket:Socket|null=null

export const getSocket = () => {
  if (!socket) {
    socket = io(process.env.NEXT_PUBLIC_SOCKET_SERVER, {
      autoConnect: false,
      auth: async (callback) => {
        try {
          const response = await fetch("/api/socket-token")
          if (!response.ok) throw new Error("Unable to authenticate socket connection")
          const { token } = await response.json()
          callback({ token })
        } catch (error) {
          console.error("Socket authentication failed", error)
          callback({})
        }
      },
    })
    socket.connect()
  }
  return socket
}
