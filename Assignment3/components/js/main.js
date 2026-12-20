import { createApp } from 'vue/dist/vue.esm-bundler.js';

// Load header component
fetch('/components/html/headerComponent.html')
    .then(response => response.text())
    .then(data => {
        document.getElementById('header').innerHTML = data;
    })
    .catch(error => console.error('Error loading header:', error));


createApp({
    data() {
        return {
            // Games page
            games: {},
            loading: false,
            loadingText: 'Loading',
            error: null,

            pageSize: window.innerWidth <= 768 ? 1 : 5,
            currentPages: {},

            // Shopping cart
            cart: JSON.parse(localStorage.getItem('windowsArchiveCart')) || [],
            cartMessage: ''
        };
    },

    computed: {
        cartTotal() {
            return this.cart.reduce((total, item) => {
                return total + item.price * item.quantity;
            }, 0);
        }
    },
    
    watch: {
        cart: {
            handler(newCart) {
                localStorage.setItem('windowsArchiveCart', JSON.stringify(newCart));
            },
            deep: true
        }
    },

    async mounted() {
        // Only load games on the games page
            if (window.location.pathname.toLowerCase().includes('gamespage')) {            this.loadingInterval = setInterval(() => {
                const dots = (this.loadingText.length - 7 + 1) % 4;
                this.loadingText = 'Loading' + '.'.repeat(dots);
            }, 500);

            await this.loadGames();

            this.handleResize = () => {
                const newPageSize = window.innerWidth <= 768 ? 1 : 5;

                if (this.pageSize !== newPageSize) {
                    this.pageSize = newPageSize;
                    this.currentPages = {};
                }
            };

            window.addEventListener('resize', this.handleResize);
        }

     // Back to top button
        this.backToTop = document.getElementById('back-to-top');

        if (this.backToTop) {
            this.handleScroll = () => {
                this.backToTop.style.display =
                    window.scrollY > 300 ? 'block' : 'none';
            };

            this.backToTop.addEventListener('click', () => {
                window.scrollTo({
                    top: 0,
                    behavior: 'smooth'
                });
            });

            window.addEventListener('scroll', this.handleScroll);
        }
    },

    beforeUnmount() {
        window.removeEventListener('resize', this.handleResize);
        window.removeEventListener('scroll', this.handleScroll);
        clearInterval(this.loadingInterval);
        clearTimeout(this.cartMessageTimeout);
    },

    methods: {
        // Shopping cart methods
        addToCart(id, name, price) {
            const existingItem = this.cart.find(item => item.id === id);

            if (existingItem) {
                existingItem.quantity++;
            } else {
                this.cart.push({
                    id: id,
                    name: name,
                    price: price,
                    quantity: 1
                });
            }

            this.cartMessage = `${name} added to cart.`;

            clearTimeout(this.cartMessageTimeout);

            this.cartMessageTimeout = setTimeout(() => {
                this.cartMessage = '';
            }, 2000);
        },

        removeFromCart(id) {
            this.cart = this.cart.filter(item => item.id !== id);
        },

        clearCart() {
            this.cart = [];
            localStorage.removeItem('windowsArchiveCart');
        },

        // Games page methods
        async loadGames() {
            this.loading = true;
            this.error = null;

            try {
                const response = await fetch('https://windows-archive.onrender.com/api/games');

                if (!response.ok) {
                    throw new Error(`API request failed: ${response.status}`);
                }

                this.games = await response.json();

            } catch (error) {
                console.error('Error loading games:', error);
                this.error = 'Failed to load games. Please try again later.';
            } finally {
                this.loading = false;
                clearInterval(this.loadingInterval);
                this.loadingText = 'Loading';
            }
        },

        visibleGames(era) {
            const page = this.currentPages[era] || 0;
            const start = page * this.pageSize;

            return this.games[era].slice(start, start + this.pageSize);
        },

        nextPage(era, totalGames) {
            const currentPage = this.currentPages[era] || 0;
            const maxPage = Math.ceil(totalGames / this.pageSize) - 1;

            if (currentPage < maxPage) {
                this.currentPages[era] = currentPage + 1;
            }
        },

        previousPage(era) {
            const currentPage = this.currentPages[era] || 0;

            if (currentPage > 0) {
                this.currentPages[era] = currentPage - 1;
            }
        },

        formatReleaseDate(timestamp) {
            return new Date(timestamp * 1000).getFullYear();
        }
    }
}).mount('#app');