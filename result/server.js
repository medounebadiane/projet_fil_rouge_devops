var express = require('express'),
    path = require('path'),
    async = require('async'),
    { Pool } = require('pg'),
    cookieParser = require('cookie-parser'),
    app = express(),
    server = require('http').Server(app),
    io = require('socket.io')(server);

// Configuration lue dans les variables d'environnement
var port = process.env.PORT || 4000;
var auteur = process.env.APP_AUTEUR || 'MEDOUNE BADIANE';
var pgUser = process.env.POSTGRES_USER || 'postgres';
var pgPassword = process.env.POSTGRES_PASSWORD || 'postgres';
var pgHost = process.env.POSTGRES_HOST || 'db';
var pgDb = process.env.POSTGRES_DB || 'postgres';

io.on('connection', function (socket) {

  socket.emit('message', { text : 'Welcome!' });

  socket.on('subscribe', function (data) {
    socket.join(data.channel);
  });
});

var pool = new Pool({
  user: pgUser,
  password: pgPassword,
  host: pgHost,
  database: pgDb
});

async.retry(
  {times: 1000, interval: 1000},
  function(callback) {
    pool.connect(function(err, client, done) {
      if (err) {
        console.error("Waiting for db");
      }
      callback(err, client);
    });
  },
  function(err, client) {
    if (err) {
      return console.error("Giving up");
    }
    console.log("Connected to db");
    getVotes(client);
  }
);

function getVotes(client) {
  client.query('SELECT vote, COUNT(id) AS count FROM votes GROUP BY vote', [], function(err, result) {
    if (err) {
      console.error("Error performing query: " + err);
    } else {
      var votes = collectVotesFromResult(result);
      io.sockets.emit("scores", JSON.stringify(votes));
    }

    setTimeout(function() {getVotes(client) }, 1000);
  });
}

function collectVotesFromResult(result) {
  var votes = {a: 0, b: 0};

  result.rows.forEach(function (row) {
    votes[row.vote] = parseInt(row.count);
  });

  return votes;
}

app.use(cookieParser());
app.use(express.urlencoded());
// Le nom de l'auteur est envoyé à la page des résultats
// Point de santé de l'API, utilisé par le smoke test du pipeline
app.get('/health', function (req, res) {
  res.json({ status: 'ok' });
});

app.get('/config', function (req, res) {
  res.json({ auteur: auteur });
});

app.use(express.static(__dirname + '/views'));

app.get('/', function (req, res) {
  res.sendFile(path.resolve(__dirname + '/views/index.html'));
});

server.listen(port, function () {
  var port = server.address().port;
  console.log('App running on port ' + port);
});
