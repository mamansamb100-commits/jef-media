const passwordInput = document.getElementById("adminPassword");
const passwordToggle = document.getElementById("passwordToggle");
const loginForm = document.getElementById("adminLoginForm");
const loginStatus = document.getElementById("adminStatus");
const loginButton = loginForm.querySelector('[type="submit"]');

passwordToggle.addEventListener("click", function () {
    const isPasswordHidden = passwordInput.type === "password";
    passwordInput.type = isPasswordHidden ? "text" : "password";
    passwordToggle.textContent = isPasswordHidden ? "Masquer" : "Afficher";
    passwordToggle.setAttribute("aria-pressed", String(isPasswordHidden));
    passwordToggle.setAttribute(
        "aria-label",
        isPasswordHidden ? "Masquer le mot de passe" : "Afficher le mot de passe"
    );
});

loginForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    loginButton.disabled = true;
    loginStatus.hidden = true;

    try {
        const response = await fetch("/api/login", {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                email: loginForm.elements.adminEmail.value,
                password: passwordInput.value
            })
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Connexion impossible.");
        location.replace("/pages/admin-dashboard.html");
    } catch (error) {
        loginStatus.textContent = error.message.includes("Failed to fetch")
            ? "Le serveur du site ne répond pas. Lancez le serveur d'administration pour vous connecter."
            : error.message;
        loginStatus.hidden = false;
    } finally {
        loginButton.disabled = false;
    }
});