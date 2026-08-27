const socket = io();

const loginScreen =
    document.getElementById("login-screen");

const gameScreen =
    document.getElementById("game-screen");

const usernameInput =
    document.getElementById("username");

const loginBtn =
    document.getElementById("login-btn");

const loginError =
    document.getElementById("login-error");

const turnDisplay =
    document.getElementById("turn");

const playersCount =
    document.getElementById("players-count");

const playerXName =
    document.getElementById("player-x-name");

const playerOName =
    document.getElementById("player-o-name");

const cells =
    document.querySelectorAll(".cell");

const resetBtn =
    document.getElementById("reset-btn");

const winnerModal =
    document.getElementById("winner-modal");

const winnerTitle =
    document.getElementById("winner-title");

const winnerMessage =
    document.getElementById("winner-message");

const connectionDot =
    document.getElementById("connection-dot");

const connectionText =
    document.getElementById("connection-text");

let mySymbol = null;
let myUsername = null;
let currentTurn = "X";


loginBtn.addEventListener(
    "click",
    login
);


usernameInput.addEventListener(
    "keydown",
    (event) => {

        if (event.key === "Enter") {
            login();
        }

    }
);


function login() {

    const username =
        usernameInput.value.trim();

    if (!username) {

        loginError.textContent =
            "Please enter a username.";

        return;
    }

    loginError.textContent = "";

    socket.emit(
        "user-login",
        username
    );
}


socket.on(
    "login-success",
    (data) => {

        myUsername = data.username;

        mySymbol = data.symbol;

        loginScreen.classList.add(
            "hidden"
        );

        gameScreen.classList.remove(
            "hidden"
        );

        turnDisplay.textContent =
            "Waiting for another player...";

        loadHistory();
    }
);


socket.on(
    "login-error",
    (message) => {

        loginError.textContent =
            message;
    }
);


socket.on(
    "move-error",
    (message) => {

        turnDisplay.textContent =
            message;
    }
);


socket.on(
    "players-update",
    (players) => {

        playersCount.textContent =
            `Players: ${players.length}/2`;

        const playerX =
            players.find(
                player =>
                    player.symbol === "X"
            );

        const playerO =
            players.find(
                player =>
                    player.symbol === "O"
            );

        playerXName.textContent =
            playerX
                ? playerX.username
                : "Waiting...";

        playerOName.textContent =
            playerO
                ? playerO.username
                : "Waiting...";
    }
);


socket.on(
    "game-start",
    (data) => {

        currentTurn =
            data.currentTurn;

        clearBoard();

        updateTurn();

        data.players.forEach(
            player => {

                if (player.symbol === "X") {

                    playerXName.textContent =
                        player.username;
                }

                if (player.symbol === "O") {

                    playerOName.textContent =
                        player.username;
                }
            }
        );
    }
);


cells.forEach(
    cell => {

        cell.addEventListener(
            "click",
            () => {

                const index =
                    Number(
                        cell.dataset.index
                    );

                if (
                    currentTurn !==
                    mySymbol
                ) {
                    return;
                }

                if (
                    cell.textContent !== ""
                ) {
                    return;
                }

                socket.emit(
                    "make-move",
                    {
                        index: index,
                        symbol: mySymbol
                    }
                );
            }
        );
    }
);


socket.on(
    "move-made",
    (data) => {

        const cell =
            cells[data.index];

        cell.textContent =
            data.symbol;

        cell.disabled = true;

        currentTurn =
            data.currentTurn;

        updateTurn();
    }
);


function updateTurn() {

    if (currentTurn === mySymbol) {

        turnDisplay.textContent =
            `Your turn (${mySymbol})`;

    } else {

        turnDisplay.textContent =
            `Opponent's turn (${currentTurn})`;
    }
}


socket.on(
    "game-over",
    (data) => {

        if (data.winner === "Draw") {

            winnerTitle.textContent =
                "It's a Draw!";

            winnerMessage.textContent =
                "Nobody won this game.";

        } else {

            const winnerPlayer =
                data.players.find(
                    player =>
                        player.symbol ===
                        data.winner
                );

            winnerTitle.textContent =
                "🏆 Winner!";

            winnerMessage.textContent =
                `${winnerPlayer.username} wins!`;
        }

        winnerModal.classList.remove(
            "hidden"
        );
    }
);


socket.on(
    "game-reset",
    () => {

        winnerModal.classList.add(
            "hidden"
        );

        clearBoard();

        mySymbol = null;
        myUsername = null;

        loginScreen.classList.remove(
            "hidden"
        );

        gameScreen.classList.add(
            "hidden"
        );

        usernameInput.value = "";

        loginError.textContent = "";

        playerXName.textContent =
            "Waiting...";

        playerOName.textContent =
            "Waiting...";

        playersCount.textContent =
            "Players: 0/2";

        turnDisplay.textContent =
            "Waiting for players...";

        currentTurn = "X";

        loadHistory();
    }
);


socket.on(
    "player-disconnected",
    (message) => {

        alert(message);
    }
);


resetBtn.addEventListener(
    "click",
    () => {

        socket.emit(
            "reset-game"
        );
    }
);


socket.on(
    "connect",
    () => {

        connectionDot.style.color =
            "#00ff88";

        connectionText.textContent =
            "Connected";
    }
);


socket.on(
    "disconnect",
    () => {

        connectionDot.style.color =
            "#ff4757";

        connectionText.textContent =
            "Disconnected";
    }
);


function clearBoard() {

    cells.forEach(
        cell => {

            cell.textContent = "";

            cell.disabled = false;
        }
    );
}


async function loadHistory() {

    const history =
        document.getElementById(
            "history"
        );

    try {

        const response =
            await fetch(
                "/api/games"
            );

        const games =
            await response.json();

        if (games.length === 0) {

            history.innerHTML =
                "<p>No games played yet.</p>";

            return;
        }

        history.innerHTML =
            games.map(
                game => {

                    const date =
                        new Date(
                            game.createdAt
                        ).toLocaleString();

                    return `
                        <div class="history-item">

                            <strong>
                                ${game.playerX}
                                (X)
                                vs
                                ${game.playerO}
                                (O)
                            </strong>

                            <div>
                                Winner:
                                ${game.winner}
                            </div>

                            <div>
                                Moves:
                                ${game.moves}
                            </div>

                            <div>
                                ${date}
                            </div>

                        </div>
                    `;
                }
            ).join("");

    } catch (error) {

        history.innerHTML =
            "<p>Unable to load game history.</p>";
    }
}