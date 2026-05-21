/**
 * The Gourmet Sweetry — Shared Footer
 * Injects the minimal footer into every page automatically.
 */
(function () {
    const year = new Date().getFullYear();
    const isUserLoggedIn = localStorage.getItem('user') !== null;
    const accountHref = isUserLoggedIn ? '/profile.html' : '/auth.html';

    const footerHTML = `
    <footer class="tgs-footer" id="tgs-footer">
        <div class="tgs-footer-inner">
            <div class="tgs-footer-grid">

                <!-- Brand column -->
                <div class="tgs-footer-brand">
                    <a href="/" class="tgs-footer-logo">
                        <img src="/img/TGS_T_500_500.png" alt="The Gourmet Sweetry Logo">
                        <span>The Gourmet Sweetry</span>
                    </a>
                    <p class="tgs-footer-tagline">
                        Handcrafted sweets from around the world — made with love, served with pride.
                    </p>
                    <div class="tgs-footer-socials">
                        <a href="#" aria-label="Facebook"><i class="bi bi-facebook"></i></a>
                        <a href="#" aria-label="Instagram"><i class="bi bi-instagram"></i></a>
                        <a href="#" aria-label="Twitter / X"><i class="bi bi-twitter-x"></i></a>
                        <a href="#" aria-label="YouTube"><i class="bi bi-youtube"></i></a>
                        <a href="#" aria-label="LinkedIn"><i class="bi bi-linkedin"></i></a>
                        <a href="mailto:the.gourmet.sweetry.tgs@gmail.com" aria-label="Email"><i class="bi bi-envelope"></i></a>
                    </div>
                </div>

                <!-- Resources column -->
                <div>
                    <span class="tgs-footer-col-title">Explore</span>
                    <ul class="tgs-footer-links">
                        <li><a href="/">Home</a></li>
                        <li><a href="/about.html">About Us</a></li>
                        <li><a href="/contact.html">Contact</a></li>
                        <li><a href="/favorites.html">My Favourites</a></li>
                        <li><a href="/tracking.html">Track Order</a></li>
                    </ul>
                </div>

                <!-- Company column -->
                <div>
                    <span class="tgs-footer-col-title">Info</span>
                    <ul class="tgs-footer-links">
                        <li><a href="/contact.html">Help &amp; Support</a></li>
                        <li><a href="/contact.html">Refund Policy</a></li>
                        <li><a href="/contact.html">Privacy Policy</a></li>
                        <li><a href="/contact.html">Terms of Service</a></li>
                        <li><a href="${accountHref}" id="footerMyAccount">My Account</a></li>
                    </ul>
                </div>

            </div>
        </div>

        <!-- Bottom bar -->
        <div class="tgs-footer-bottom">
            <p>
                &copy; <a href="/">The Gourmet Sweetry</a>. All rights reserved ${2025}. 
                &nbsp;|&nbsp; 49,Adarsh Society near causeway road singanpore katargam Surat Gujarat
                &nbsp;|&nbsp; <a href="tel:+911234567890">+91 1234567890</a>
            </p>
        </div>
    </footer>`;

    // Inject footer before </body>
    document.addEventListener('DOMContentLoaded', function () {
        // Remove any existing old footer first
        const oldFooter = document.querySelector('footer:not(#tgs-footer)');
        if (oldFooter) oldFooter.remove();

        // Don't add footer on admin pages
        const adminPages = ['/admin.html', '/admin-login.html', '/view-users.html', '/verify-firebase.html'];
        const isAdmin = adminPages.some(p => window.location.pathname.endsWith(p));
        if (isAdmin) return;

        document.body.insertAdjacentHTML('beforeend', footerHTML);
    });
})();
