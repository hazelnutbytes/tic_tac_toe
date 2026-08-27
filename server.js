const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const mongoose = require("mongoose");
const cors = require("cors");
const path = require("path");
require("dotenv").config();

const Game = require("./models/Game");

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

mongoose
    .connect(process.env.MONGO_URI)
    .then(() => {
        console.log("MongoDB connected successfully");
    })
    .catch((error) => {
        console.error("MongoDB connection failed:", error.message);
    });

let players = [];

let board = [
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    ""
];

let currentTurn = "X";
let gameStarted = false;
let gameOver = false;
let totalMoves = 0;

function resetGame() {
    players = [];

    board = [
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        ""
    ];

    currentTurn = "X";
    gameStarted = false;
    gameOver = false;
    totalMoves = 0;
}

function checkWinner() {

    const winningPatterns = [
        [0, 1, 2],
        [3, 4, 5],
        [6, 7, 8],
        [0, 3, 6],
        [1, 4, 7],
        [2, 5, 8],
        [0, 4, 8],
        [2, 4, 6]
    ];

    for (const pattern of winningPatterns) {

        const [a, b, c] = pattern;

        if (
            board[a] !== "" &&
            board[a] === board[b] &&
            board[a] === board[c]
        ) {
            return board[a];
        }
    }

    if (!board.includes("")) {
        return "Draw";
    }

    return null;
}

async function saveGame(winner) {

    if (players.length < 2) {
        return;
    }

    try {

        const playerX = players.find(
            player => player.symbol === "X"
        );

        const playerO = players.find(
            player => player.symbol === "O"
        );

        let winnerName;

        if (winner === "Draw") {
            winnerName = "Draw";
        } else {
            const winningPlayer = players.find(
                player => player.symbol === winner
            );

            winnerName = winningPlayer
                ? winningPlayer.username
                : winner;
        }

        const game = new Game({
            playerX: playerX.username,
            playerO: playerO.username,
            winner: winnerName,
            moves: totalMoves
        });

        await game.save();

        console.log("Game saved to MongoDB");

    } catch (error) {

        console.error(
            "Error saving game:",
            error.message
        );
    }
}

app.get("/api/games", async (req, res) => {

    try {

        const games = await Game.find()
            .sort({ createdAt: -1 })
            .limit(20);

        res.json(games);

    } catch (error) {

        res.status(500).json({
            message: "Error fetching game history"
        });
    }
});

io.on("connection", (socket) => {

    console.log(
        "User connected:",
        socket.id
    );

    socket.on("user-login", (username) => {

        username = username.trim();

        if (!username) {

            socket.emit(
                "login-error",
                "Username is required."
            );

            return;
        }

        if (players.length >= 2) {

            socket.emit(
                "login-error",
                "Game is full. Please wait for the next game."
            );

            return;
        }

        const usernameExists = players.some(
            player =>
                player.username.toLowerCase() ===
                username.toLowerCase()
        );

        if (usernameExists) {

            socket.emit(
                "login-error",
                "Username is already taken."
            );

            return;
        }

        const symbol =
            players.length === 0
                ? "X"
                : "O";

        const player = {
            id: socket.id,
            username: username,
            symbol: symbol
        };

        players.push(player);

        socket.emit("login-success", {
            username: username,
            symbol: symbol
        });

        io.emit(
            "players-update",
            players
        );

        if (players.length === 2) {

            gameStarted = true;
            currentTurn = "X";

            io.emit("game-start", {
                board: board,
                currentTurn: currentTurn,
                players: players
            });
        }
    });

    socket.on("make-move", ({ index, symbol }) => {

        if (!gameStarted || gameOver) {
            return;
        }

        const player = players.find(
            player => player.id === socket.id
        );

        if (!player) {
            return;
        }

        if (player.symbol !== symbol) {
            return;
        }

        if (currentTurn !== symbol) {

            socket.emit(
                "move-error",
                "It is not your turn."
            );

            return;
        }

        if (
            index < 0 ||
            index > 8 ||
            board[index] !== ""
        ) {
            return;
        }

        board[index] = symbol;

        totalMoves++;

        const winner = checkWinner();

        io.emit("move-made", {
            index: index,
            symbol: symbol,
            board: board,
            currentTurn:
                symbol === "X"
                    ? "O"
                    : "X"
        });

        if (winner) {

            gameOver = true;

            saveGame(winner);

            io.emit("game-over", {
                winner: winner,
                board: board,
                players: players
            });

            setTimeout(() => {

                io.emit("game-reset");

                resetGame();

                io.emit(
                    "players-update",
                    players
                );

            }, 5000);

            return;
        }

        currentTurn =
            symbol === "X"
                ? "O"
                : "X";
    });

    socket.on("reset-game", () => {

        if (players.length !== 2) {
            return;
        }

        board = [
            "",
            "",
            "",
            "",
            "",
            "",
            "",
            ""
        ];

        currentTurn = "X";
        gameOver = false;
        totalMoves = 0;

        io.emit("game-reset");

        io.emit("game-start", {
            board: board,
            currentTurn: currentTurn,
            players: players
        });
    });

    socket.on("disconnect", () => {

        console.log(
            "User disconnected:",
            socket.id
        );

        const disconnectedPlayer =
            players.find(
                player =>
                    player.id === socket.id
            );

        if (!disconnectedPlayer) {
            return;
        }

        io.emit(
            "player-disconnected",
            `${disconnectedPlayer.username} disconnected.`
        );

        resetGame();

        io.emit("game-reset");

        io.emit(
            "players-update",
            players
        );
    });
});

const PORT =
    process.env.PORT || 4000;

server.listen(PORT, () => {

    console.log(
        `Server running on http://localhost:${PORT}`
    );
});