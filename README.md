# Chiquipong

Juego de **tenis de mesa real en 3D** multijugador en tiempo real hecho con **Node.js + WebSockets + Three.js**, sin dependencias externas en el servidor (`npm install` no es necesario).

## Características
- **Mesa 3D con proporciones reales (ITTF)**: gravedad, bote sobre la mesa, red con colisión real, efectos de curva (*sidespin* / *topspin*) y remates.
- **Perspectiva en primera persona detrás de tu lado de la mesa**: cada jugador ve siempre desde su propio extremo mirando hacia el oponente.
- **Sombra proyectada y aro de bote en la mesa** para calcular la profundidad fácilmente, más sonidos sintetizados de ping pong.
- **Reglas reales de tenis de mesa**: saque alternado cada 2 puntos, doble bote, pelota fuera, diferencia de 2 puntos en deuce.
- **Salas privadas con código de 4 caracteres** y enlace directo (`/?room=XXXX`) + **modo práctica vs Bot 3D** (Fácil, Medio, Difícil).

## Controles
- **Mover el mouse** (o arrastrar en táctil): posiciona la paleta en 3D y controla dirección/efecto según la velocidad del movimiento.
- **Clic izquierdo** o **Espacio**: sacar (cuando es tu turno de saque) o **rematar** durante el punto.

## Requisitos e inicio rápido

Si aún no tienes Node.js instalado en Debian / Ubuntu:

```bash
sudo apt update && sudo apt install -y nodejs
```

Inicia el servidor:

```bash
cd /home/nehemias/Proyectos/ping-pong
node server.js
```

Por defecto escucha en `0.0.0.0:3000`. Puedes cambiar el puerto con:

```bash
PORT=8080 node server.js
```

Abre `http://localhost:3000` en tu navegador.

## Cómo hostearlo para jugar con amigos

### Opción A: Port Forwarding en tu router (desde tu PC)
1. Inicia el servidor (`node server.js`).
2. Abre el puerto TCP `3000` en tu firewall (si usas `ufw`):
   ```bash
   sudo ufw allow 3000/tcp
   ```
3. En tu router, crea una regla de **Port Forwarding** del puerto externo `3000` (TCP) hacia la IP LAN de tu PC (puerto interno `3000`).
4. Comparte `http://<tu-ip-publica>:3000` o el enlace de invitación (`/?room=XXXX`).

### Opción B: VPS propio con HTTPS y WebSockets (Caddy / Nginx)
El cliente detecta automáticamente `ws://` o `wss://`.

Con **Caddy** (`/etc/caddy/Caddyfile`):
```caddy
pong.tudominio.com {
    reverse_proxy 127.0.0.1:3000
}
```

Con **Nginx**:
```nginx
server {
    listen 80;
    server_name pong.tudominio.com;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
    }
}
```

Endpoint de monitoreo: `GET /health`.
