const base = "ws://127.0.0.1:8788/api/boards/";

const room1 = "33a669c2-a302-4e5d-a7bd-5675b2d873fd";
const room2 = "d8b18cd9-b033-4893-a56a-7198a6a184f5";

const a = new WebSocket(base + room1 + "/ws");
const b = new WebSocket(base + room1 + "/ws");
const c = new WebSocket(base + room2 + "/ws");

let receivedB = false;
let receivedC = false;

b.onmessage = e => {
    if (JSON.parse(e.data).type === "test") {
        receivedB = true;
    }
};

c.onmessage = e => {
    if (JSON.parse(e.data).type === "test") {
        receivedC = true;
    }
};

Promise.all([a, b, c].map(socket =>
    new Promise((resolve, reject) => {
        socket.addEventListener("open", resolve, { once: true });
        socket.addEventListener("error", reject, { once: true });
    })
)).then(() => {
    console.log("All 3 users connected");

    a.send(JSON.stringify({
        type: "test",
        message: "Room 1 only"
    }));

    setTimeout(() => {
        console.log("User B received:", receivedB);
        console.log("User C received:", receivedC);

        console.log(receivedB && !receivedC
            ? "PASS: Room isolation works"
            : "FAIL: Room isolation");

        [a, b, c].forEach(socket => socket.close());
        process.exit(receivedB && !receivedC ? 0 : 1);
    }, 2000);
}).catch(() => {
    console.log("FAIL: Connection error");
    process.exit(1);
});

setTimeout(() => {
    console.log("FAIL: Timeout");
    process.exit(1);
}, 10000);
