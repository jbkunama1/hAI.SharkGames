FROM nginxinc/nginx-unprivileged:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY index.html style.css app.js /usr/share/nginx/html/
COPY games.json /usr/share/nginx/html/games.json
COPY assets/ /usr/share/nginx/html/assets/
EXPOSE 8080
