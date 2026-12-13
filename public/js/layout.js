document.addEventListener('DOMContentLoaded', async () => {
    const currentPage = window.location.pathname.split('/').pop() || 'index.html';

    const headerHTML = `
    <div class="top-bar">
      <div class="container top-bar-inner">
        <div class="top-contact">
          <span>📞 +40 740 857 010</span>
          <span>✉️ contact@bistrocatering.ro</span>
        </div>
        <div class="top-socials">
          <a href="#" class="social-dot" title="Twitter">𝕏</a>
          <a href="#" class="social-dot" title="Facebook">f</a>
          <a href="#" class="social-dot" title="Instagram">◎</a>
          <a href="https://github.com" target="_blank" class="social-dot" title="GitHub">⌥</a>
        </div>
      </div>
    </div>
    <nav class="navbar">
      <div class="container navbar-inner">
        <a href="index.html" class="brand-logo">
          <svg width="36" height="36" viewBox="0 0 36 36" fill="none">
            <circle cx="18" cy="18" r="17" stroke="#AD343E" stroke-width="2"/>
            <path d="M9 20H27C27 24.5 23 28 18 28C13 28 9 24.5 9 20Z" fill="#AD343E"/>
            <path d="M14 11C14 13 15.5 14 15.5 16M18 9C18 11.5 19.5 12.5 19.5 15M22 11C22 13 23.5 14 23.5 16" stroke="#AD343E" stroke-width="1.8" stroke-linecap="round"/>
          </svg>
          <span class="brand-name">Bistro Catering</span>
        </a>

        <ul class="nav-links">
          <li><a href="index.html" class="${currentPage === 'index.html' ? 'active' : ''}">Acasă & Meniu</a></li>
          <li><a href="comenzi.html" data-requires-role="director,bucatar,livrator" class="${currentPage === 'comenzi.html' ? 'active' : ''}">Comenzi</a></li>
          <li><a href="stoc.html" data-requires-role="director,bucatar" class="${currentPage === 'stoc.html' ? 'active' : ''}">Stocuri</a></li>
          <li><a href="personal.html" data-requires-role="director" class="${currentPage === 'personal.html' ? 'active' : ''}">Personal</a></li>
          <li><a href="rapoarte.html" data-requires-role="director" class="${currentPage === 'rapoarte.html' ? 'active' : ''}">Rapoarte</a></li>
        </ul>

        <div class="nav-actions" id="authActions">
          <a href="login.html" class="btn-pill btn-outline btn-sm">Autentificare</a>
        </div>
      </div>
    </nav>
  `;

    const footerHTML = `
    <footer class="bistro-footer">
      <div class="container">
        <div class="footer-grid">
          <div>
            <div class="footer-brand">Bistro Catering</div>
            <p style="font-size: 14px; max-width: 320px;">
              Sistem integrat de management pentru evenimente culinare, gestiunea stocurilor, personalului și raportare avansată.
            </p>
          </div>
          <div>
            <h4 style="color: #fff; margin-bottom: 12px;">Navigare Rapidă</h4>
            <p style="font-size: 14px;"><a href="index.html" style="color:#DBDFD0; text-decoration:none;">Catalog Produse</a></p>
            <p style="font-size: 14px;"><a href="comenzi.html" style="color:#DBDFD0; text-decoration:none;">Gestiune Comenzi</a></p>
            <p style="font-size: 14px;"><a href="rapoarte.html" style="color:#DBDFD0; text-decoration:none;">Export Rapoarte PDF / Excel</a></p>
          </div>
          <div>
            <h4 style="color: #fff; margin-bottom: 12px;">Program & Contact</h4>
            <p style="font-size: 14px;">Luni – Duminică: 08:00 – 22:00</p>
            <p style="font-size: 14px;">Galați, România</p>
          </div>
        </div>
        <div class="footer-bottom">
          © 2026 Bistro Catering — Proiect Baze de Date Avansate (PostgreSQL & Node.js)
        </div>
      </div>
    </footer>
  `;

    document.body.insertAdjacentHTML('afterbegin', headerHTML);
    document.body.insertAdjacentHTML('beforeend', footerHTML);

    try {
        const res = await fetch('/api/auth/me');
        const data = await res.json();
        const authBox = document.getElementById('authActions');

        if (data.authenticated && data.user) {
            window.currentUser = data.user;
            authBox.innerHTML = `
        <span class="user-pill">${data.user.nume} (${data.user.rol})</span>
        <button id="logoutBtn" class="btn-pill btn-outline btn-sm">Ieșire</button>
      `;

            document.getElementById('logoutBtn').addEventListener('click', async () => {
                await fetch('/api/auth/logout', { method: 'POST' });
                window.location.href = 'login.html';
            });

            document.querySelectorAll('[data-requires-role]').forEach((el) => {
                const allowed = el.getAttribute('data-requires-role').split(',').map((r) => r.trim());
                if (!allowed.includes(data.user.rol)) {
                    el.classList.add('role-hidden');
                }
            });
        } else {
            document.querySelectorAll('[data-requires-role]').forEach((el) => {
                el.classList.add('role-hidden');
            });
        }
    } catch (err) {
        console.warn('Sesiune indisponibilă:', err);
    }
});