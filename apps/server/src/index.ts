import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import { RoomError, RoomManager, cleanName, cleanToken } from '@salon/platform';
import type { Ack, ClientToServer, Room, ServerToClient } from '@salon/platform';
import { gedikEngine } from '@salon/game-gedik';
import { divanEngine } from '@salon/game-divan';

/** Sunucuya bağlı oyunlar. Yeni oyun: motorunu buraya ekle. */
const rooms = new RoomManager({
  [gedikEngine.id]: gedikEngine,
  [divanEngine.id]: divanEngine,
});

const PORT = Number(process.env.PORT ?? 3001);
const WEB_DIST = resolve(fileURLToPath(new URL('.', import.meta.url)), '../../web/dist');

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json',
  '.glb': 'model/gltf-binary',
  '.mp3': 'audio/mpeg',
  '.ico': 'image/x-icon',
};

/** Derlenmiş web uygulamasını sunar (npm run build sonrası). */
function lanAddresses(): string[] {
  const out: string[] = [];
  for (const list of Object.values(networkInterfaces())) {
    for (const a of list ?? []) if (a.family === 'IPv4' && !a.internal) out.push(a.address);
  }
  return out;
}

const http = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', 'http://x');
    // QR kod için: telefonların ulaşabileceği yerel ağ adresleri.
    if (url.pathname === '/api/info') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ lan: lanAddresses() }));
      return;
    }
    let file = normalize(join(WEB_DIST, decodeURIComponent(url.pathname)));
    if (!file.startsWith(WEB_DIST)) throw new Error('yol dışı');
    const st = await stat(file).catch(() => null);
    if (!st || st.isDirectory()) file = join(WEB_DIST, 'index.html');
    const body = await readFile(file);
    const cache = file.includes('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache';
    res.writeHead(200, { 'Content-Type': MIME[extname(file)] ?? 'application/octet-stream', 'Cache-Control': cache });
    res.end(body);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Web uygulaması derlenmemiş. Önce: npm run build');
  }
});

const io = new Server<ClientToServer, ServerToClient, Record<string, never>, { code?: string; seatId?: string }>(http, {
  cors: { origin: true },
});

function broadcast(room: Room) {
  for (const seat of room.seats) {
    if (!seat.socketId) continue;
    io.to(seat.socketId).emit('room:state', rooms.roomState(room, seat.id));
    io.to(seat.socketId).emit('game:view', rooms.view(room, seat.id));
  }
}

function guard<T extends object>(ack: Ack<T> | undefined, fn: () => T | void) {
  try {
    const r = fn();
    if (typeof ack === 'function') ack({ ok: true, ...(r ?? {}) } as { ok: true } & T);
  } catch (e) {
    const error = e instanceof RoomError ? e.message : 'Sunucu hatası';
    if (!(e instanceof RoomError)) console.error(e);
    if (typeof ack === 'function') ack({ ok: false, error });
  }
}

io.on('connection', (socket) => {
  const current = () => {
    const room = socket.data.code ? rooms.get(socket.data.code) : undefined;
    if (!room || !socket.data.seatId) throw new RoomError('Bir odada değilsin');
    return { room, seatId: socket.data.seatId };
  };

  const enter = (room: Room, seatId: string) => {
    if (socket.data.code && socket.data.code !== room.code) {
      const old = rooms.get(socket.data.code);
      if (old && socket.data.seatId) {
        rooms.leave(old, socket.data.seatId);
        broadcast(old);
      }
    }
    socket.data.code = room.code;
    socket.data.seatId = seatId;
    broadcast(room);
  };

  socket.on('room:create', (p, ack) =>
    guard(ack, () => {
      const { room, seat } = rooms.create(p?.gameId, cleanName(p?.name), cleanToken(p?.token), socket.id);
      enter(room, seat.id);
      return { code: room.code };
    }),
  );

  socket.on('room:join', (p, ack) =>
    guard(ack, () => {
      const { room, seat } = rooms.join(p?.gameId, p?.code, cleanName(p?.name), cleanToken(p?.token), socket.id);
      enter(room, seat.id);
      return { code: room.code };
    }),
  );

  socket.on('room:leave', () =>
    guard(undefined, () => {
      const { room, seatId } = current();
      rooms.leave(room, seatId);
      socket.data.code = undefined;
      socket.data.seatId = undefined;
      broadcast(room);
    }),
  );

  socket.on('room:options', (p) =>
    guard(undefined, () => {
      const { room, seatId } = current();
      rooms.setOptions(room, seatId, p);
      broadcast(room);
    }),
  );

  socket.on('game:start', (ack) =>
    guard(ack, () => {
      const { room, seatId } = current();
      rooms.start(room, seatId);
      broadcast(room);
    }),
  );

  socket.on('game:move', (m, ack) =>
    guard(ack, () => {
      const { room, seatId } = current();
      for (const priv of rooms.move(room, seatId, m)) {
        const seat = room.seats.find((s) => s.id === priv.playerId);
        if (seat?.socketId) io.to(seat.socketId).emit('game:private', priv.data);
      }
      broadcast(room);
    }),
  );

  socket.on('game:reset', () =>
    guard(undefined, () => {
      const { room, seatId } = current();
      rooms.reset(room, seatId);
      broadcast(room);
    }),
  );

  socket.on('chat:send', (text, ack) =>
    guard(ack, () => {
      const { room, seatId } = current();
      rooms.chat(room, seatId, text);
      broadcast(room);
    }),
  );

  socket.on('disconnect', () => {
    const room = socket.data.code ? rooms.get(socket.data.code) : undefined;
    if (!room) return;
    rooms.disconnect(room, socket.id);
    broadcast(room);
  });
});

setInterval(() => rooms.sweep(), 5 * 60 * 1000).unref();

http.listen(PORT, '0.0.0.0', () => {
  console.log(`Oyun Salonu sunucusu: http://localhost:${PORT}`);
  for (const ip of lanAddresses()) console.log(`  Telefondan (aynı Wi-Fi): http://${ip}:${PORT}`);
});
