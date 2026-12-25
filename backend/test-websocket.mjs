const url = "ws://127.0.0.1:8788/api/boards/33a669c2-a302-4e5d-a7bd-5675b2d873fd/ws";

const a = new WebSocket(url);
const b = new WebSocket(url);

a.onopen = () => console.log("User A connected");
b.onopen = () => console.log("User B connected");

a.onmessage = e => console.log("User A received:", e.data);
b.onmessage = e => console.log("User B received:", e.data);

a.onerror = e => console.error("User A error:", e);
b.onerror = e => console.error("User B error:", e);

Promise.all([a, b].map(socket =>
    new Promise(resolve =>
        socket.addEventListener("open", resolve, { once: true })
    )
)).then(() => {
    a.send(JSON.stringify({
        type: "test",
        message: "Hello from User A"
    }));
});

setTimeout(() => {
    a.close();
    b.close();
    process.exit(0);
}, 10000);

