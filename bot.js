import WebSocket from 'ws';
import dotenv from 'dotenv';
dotenv.config();

const BOT_USER_ID = process.env.BOT_USER_ID;
const OAUTH_TOKEN = process.env.OAUTH_TOKEN;
const CLIENT_ID = process.env.CLIENT_ID;

const User_Agent = process.env.User_Agent;

const SWAG_API_URL = process.env.SWAG_API_URL; //https://swag.nomaakip.xyz/api
const SWAG_API_KEY = process.env.SWAG_API_KEY;

const TETRIO_CHANNEL_URL = process.env.TETRIO_CHANNEL_ENDPOINTS_URL; // https://ch.tetr.io/api

const CHAT_CHANNEL_USER_ID = process.env.CHANNEL_CHAT_ID; // This is the User ID of the channel that the bot will join and listen to chat messages of

const EVENTSUB_WEBSOCKET_URL = 'wss://eventsub.wss.twitch.tv/ws';

var websocketSessionID;

// Start executing the bot from here
(async () => {
	// Verify that the authentication is valid
	await getAuth();

	// Start WebSocket client and register handlers
	const websocketClient = startWebSocketClient();
})();

// WebSocket will persist the application loop until you exit the program forcefully

async function getAuth() {
	// https://dev.twitch.tv/docs/authentication/validate-tokens/#how-to-validate-a-token
	let response = await fetch('https://id.twitch.tv/oauth2/validate', {
		method: 'GET',
		headers: {
			'Authorization': 'OAuth ' + OAUTH_TOKEN
		}
	});

	if (response.status != 200) {
		let data = await response.json();
		console.error("Token is not valid. /oauth2/validate returned status code " + response.status);
		console.error(data);
		process.exit(1);
	}

	console.log("Validated token.");
}

async function TETRIO_CHANNEL_API_Request() {
	let tetrio_username = "artibun" // placeholder username
	const request = await fetch(TETRIO_CHANNEL_URL + "/users/" + tetrio_username); {
		method: "GET"
	}
	const response = await request.json();
	const tetriouserprofileinfo = response.data;

	sendChatMessage(
		tetriouserprofileinfo.username + " || friends: " + tetriouserprofileinfo.friend_count +" || role: " + tetriouserprofileinfo.role + " || " + tetriouserprofileinfo.bio + " || connections: Twitch: " + tetriouserprofileinfo.connections.twitch.username
	)
}

async function Swagsocial_API_Request() {
	let swag_username = "alexqwsa" // placeholder username
	const request = await fetch(SWAG_API_URL + "/@" + swag_username); {
		method: "GET"
	}
	const response = await request.json();
	const swagsocialuserprofileinfo = response.user;
    console.log(swagsocialuserprofileinfo)
	sendChatMessage(
		"@"+swagsocialuserprofileinfo.username + " || UID: " + swagsocialuserprofileinfo.id + " || lastfm username: " + swagsocialuserprofileinfo.lastfm_username + " || " + swagsocialuserprofileinfo.bio + " || status: " + swagsocialuserprofileinfo.status_text
	)
}

function startWebSocketClient() {
	let websocketClient = new WebSocket(EVENTSUB_WEBSOCKET_URL);

	websocketClient.on('error', console.error);

	websocketClient.on('open', () => {
		console.log('WebSocket connection opened to ' + EVENTSUB_WEBSOCKET_URL);
	});

	websocketClient.on('message', (data) => {
		handleWebSocketMessage(JSON.parse(data.toString()));
	});

	return websocketClient;
}

function handleWebSocketMessage(data) {
	switch (data.metadata.message_type) {
		case 'session_welcome': // First message you get from the WebSocket server when connecting
			websocketSessionID = data.payload.session.id; // Register the Session ID it gives us

			// Listen to EventSub, which joins the chatroom from your bot's account
			registerEventSubListeners();
			break;
	case 'notification': // An EventSub notification has occurred, such as channel.chat.message
			switch (data.metadata.subscription_type) {
				case 'channel.chat.message':
					// First, print the message to the program's console.
					console.log(`MSG #${data.payload.event.broadcaster_user_login} <${data.payload.event.chatter_user_login}> ${data.payload.event.message.text}`);

					
					if (data.payload.event.message.text.trim() == "aga") {
						sendChatMessage("waga")
					}
                   else if  (data.payload.event.message.text.trim() == "swag post this") {
					fetch(SWAG_API_URL + '/post', {
                      method: 'POST',
                      headers: {
                      'Content-Type': 'application/json',
					  'Authorization': 'Bearer ' + SWAG_API_KEY,
                      'User-Agent': User_Agent
                      },
                      body: JSON.stringify({
						"content": "g"
                      })
                      })
						
					}
					else if (data.payload.event.message.text.trim() == "buh") {
						sendChatMessage("@" + data.payload.event.chatter_user_login + "buh")
					}
					else if (data.payload.event.message.text.trim() == ":3") {
						sendChatMessage(";3")
					}
					else if (data.payload.event.message.text.trim() == ">teto") {
                       TETRIO_CHANNEL_API_Request()
					}
					else if (data.payload.event.message.text.trim() == ">swag") {
                       Swagsocial_API_Request()
					}

					break;
			}
	}
}

async function sendChatMessage(chatMessage) {
	let response = await fetch('https://api.twitch.tv/helix/chat/messages', {
		method: 'POST',
		headers: {
			'Authorization': 'Bearer ' + OAUTH_TOKEN,
			'Client-Id': CLIENT_ID,
			'Content-Type': 'application/json'
		},
		body: JSON.stringify({
			broadcaster_id: CHAT_CHANNEL_USER_ID,
			sender_id: BOT_USER_ID,
			message: chatMessage
		})
	});

	if (response.status != 200) {
		let data = await response.json();
		console.error("Failed to send chat message");
		console.error(data);
	} else {
		console.log("Sent chat message: " + chatMessage);
	}
}

async function registerEventSubListeners() {
	// Register channel.chat.message
	let response = await fetch('https://api.twitch.tv/helix/eventsub/subscriptions', {
		method: 'POST',
		headers: {
			'Authorization': 'Bearer ' + OAUTH_TOKEN,
			'Client-Id': CLIENT_ID,
			'Content-Type': 'application/json'
		},
		body: JSON.stringify({
			type: 'channel.chat.message',
			version: '1',
			condition: {
				broadcaster_user_id: CHAT_CHANNEL_USER_ID,
				user_id: BOT_USER_ID
			},
			transport: {
				method: 'websocket',
				session_id: websocketSessionID
			}
		})
	});

	if (response.status != 202) {
		let data = await response.json();
		console.error("Failed to subscribe to channel.chat.message. API call returned status code " + response.status);
		console.error(data);
		process.exit(1);
	} else {
		const data = await response.json();
		console.log(`Subscribed to channel.chat.message [${data.data[0].id}]`);
	}
}