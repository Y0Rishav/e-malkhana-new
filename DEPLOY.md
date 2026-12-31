    cp .env.example .env

    npm ci --include=dev
    npm run db:generate
    npm run db:seed:check

    npm run db:deploy
    npm run db:seed

    npm run build
    npm start

