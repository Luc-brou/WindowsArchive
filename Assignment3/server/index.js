import express from 'express';
import dotenv from 'dotenv';

dotenv.config();

const app = express();

app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET');
    next();
});

const PORT = process.env.PORT || 3000;

// Delay helper
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

// Get Twitch access token
let accessToken = null;
let tokenExpiry = 0;

async function getAccessToken() {
    if (accessToken && Date.now() < tokenExpiry) {
        return accessToken;
    }

    const response = await fetch('https://id.twitch.tv/oauth2/token', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: new URLSearchParams({
            client_id: process.env.TWITCH_CLIENT_ID,
            client_secret: process.env.TWITCH_CLIENT_SECRET,
            grant_type: 'client_credentials'
        })
    });

    if (!response.ok) {
        throw new Error('Failed to authenticate with Twitch');
    }

    const data = await response.json();

    accessToken = data.access_token;
    tokenExpiry = Date.now() + (data.expires_in - 60) * 1000;

    return accessToken;
}

app.get('/api/games', async (req, res) => {
    try {
        const token = await getAccessToken();

        const eras = [
            { name: '1985–1994', start: 473385600, end: 788918400 },
            { name: '1995–2000', start: 788918400, end: 978307200 },
            { name: '2001–2009', start: 978307200, end: 1262304000 },
            { name: '2012–2019', start: 1325376000, end: 1577836800 }
        ];

        const results = {};

        for (const era of eras) {
            results[era.name] = [];
        }

        const batchSize = 500;
        let offset = 0;

        // Continue searching until every era has 10 games
        while (
            eras.some(era => results[era.name].length < 10) 
            && offset < 10000
        ) {
            let popularityResponse;
            let retries = 0;

            // Get popular game IDs, retrying if rate limited
            while (true) {
                popularityResponse = await fetch(
                    'https://api.igdb.com/v4/popularity_primitives',
                    {
                        method: 'POST',
                        headers: {
                            'Client-ID': process.env.TWITCH_CLIENT_ID,
                            'Authorization': `Bearer ${token}`,
                            'Content-Type': 'text/plain'
                        },
                        body: `
                            fields game_id, value;
                            where popularity_type = 1;
                            sort value desc;
                            limit ${batchSize};
                            offset ${offset};
                        `
                    }
                );

                if (popularityResponse.status === 429 && retries < 5) {
                    retries++;
                    console.log(`IGDB rate limit reached. Retry ${retries}/5 in 2 seconds...`);
                    await delay(2000);
                    continue;
                }

                break;
            }

            const popularityData = await popularityResponse.text();

            if (!popularityResponse.ok) {
                throw new Error(`IGDB popularity error ${popularityResponse.status}: ${popularityData}`);
            }

            const popularGames = JSON.parse(popularityData);

            if (popularGames.length === 0) {
                break;
            }

            const gameIds = popularGames
                .map(game => game.game_id)
                .filter(Boolean);

          // Get game details
        const response = await fetch('https://api.igdb.com/v4/games', {
            method: 'POST',
            headers: {
                'Client-ID': process.env.TWITCH_CLIENT_ID,
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'text/plain'
            },
            body: `
                fields name, cover.url, first_release_date,
                    summary, genres.name, platforms.name,
                    rating, rating_count;

                where id = (${gameIds.join(',')})
                & platforms = (6)
                & cover != null;
            `
        });

        const data = await response.text();

        if (!response.ok) {
            throw new Error(`IGDB games error ${response.status}: ${data}`);
        }

        const games = JSON.parse(data);

        // Get Windows release dates for these games
        const releaseResponse = await fetch('https://api.igdb.com/v4/release_dates', {
            method: 'POST',
            headers: {
                'Client-ID': process.env.TWITCH_CLIENT_ID,
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'text/plain'
            },
            body: `
                fields game, date, platform;
                where game = (${games.map(game => game.id).join(',')})
                & platform = 6
                & date != null;
                sort date asc;
                limit 500;
            `
        });

        const releaseData = await releaseResponse.text();

        if (!releaseResponse.ok) {
            throw new Error(`IGDB release dates error ${releaseResponse.status}: ${releaseData}`);
        }

        const releases = JSON.parse(releaseData);

        // Find the earliest Windows release for each game
        const pcReleaseDates = new Map();

        for (const release of releases) {
            if (
                !pcReleaseDates.has(release.game) ||
                release.date < pcReleaseDates.get(release.game)
            ) {
                pcReleaseDates.set(release.game, release.date);
            }
        }

        // Process games in popularity order
        const gameMap = new Map(games.map(game => [game.id, game]));

        for (const popular of popularGames) {
            const game = gameMap.get(popular.game_id);

            if (!game) continue;

            const pcReleaseDate = pcReleaseDates.get(game.id);

            // Exclude games that didn't originally release on PC
            if (pcReleaseDate !== game.first_release_date) continue;

            for (const era of eras) {
                if (
                    results[era.name].length < 10 &&
                    game.first_release_date >= era.start &&
                    game.first_release_date < era.end
                ) {
                    results[era.name].push(game);
                }
            }
        }

            offset += batchSize;

            // Pause between batches to avoid rate limits
            await delay(300);
        }

        res.json(results);

    } catch (error) {
        console.error('Error fetching games:', error);
        res.status(500).json({ error: 'Failed to fetch games' });
    }
});

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});