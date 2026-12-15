import { API_URL } from "@/features/config";
import { resolveUploadedImageUrl } from "@/shared";

const AUTH_API_URL = `${API_URL}/auth`;

export async function login(userData) {
    const response = await fetch(`${AUTH_API_URL}/login`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            email: userData.userEmail,
            password: userData.userPassword,
        }),
    });

    const data = await response.json();

    if (!response.ok) {
        const error = new Error(data.error || "Error al iniciar sesión");
        error.code = data.code;
        error.attempts = data.attempts;
        error.remaining = data.remaining;
        error.secondsLeft = data.secondsLeft;
        error.lockedUntil = data.lockedUntil;
        throw error;
    }

    return data;
}

export async function getProfile() {
    const token = sessionStorage.getItem("token");

    const response = await fetch(`${AUTH_API_URL}/profile`, {
        method: "GET",
        headers: {
            Authorization: `Bearer ${token}`,
        },
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.error || "Error al obtener el perfil del usuario");
    }

    return data;
}

export function getUserInitials(name = "") {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return "U";
    if (parts.length === 1) return parts[0][0].toUpperCase();
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export async function updateProfile(profileData) {
    const token = sessionStorage.getItem("token");
    const uploadedAvatarUrl = await resolveUploadedImageUrl(
        profileData.userAvatarFile,
        "users"
    );

    const response = await fetch(`${AUTH_API_URL}/profile`, {
        method: "PUT",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
            userPhone: profileData.userPhone,
            userAddress: profileData.userAddress,
            ...(uploadedAvatarUrl ? { userAvatarUrl: uploadedAvatarUrl } : {}),
        }),
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.error || "Error al actualizar los datos del perfil");
    }

    return data.profile;
}

export async function requestPasswordReset(email) {
    const response = await fetch(`${AUTH_API_URL}/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
    });

    const data = await response.json();
    if (!response.ok) {
        const error = new Error(
            data.error || "No se pudo enviar el código de recuperación"
        );
        error.code = data.code;
        throw error;
    }

    return data;
}

export async function verifyResetCode({ email, code }) {
    const response = await fetch(`${AUTH_API_URL}/verify-reset-code`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code }),
    });

    const data = await response.json();
    if (!response.ok) {
        throw new Error(data.error || "El código ingresado es incorrecto o ha expirado");
    }

    return data;
}

export async function resetPassword({ email, code, newPassword }) {
    const response = await fetch(`${AUTH_API_URL}/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code, newPassword }),
    });

    const data = await response.json();
    if (!response.ok) {
        throw new Error(data.error || "No se pudo actualizar la contraseña");
    }

    return data;
}

export async function submitSupportRequest(payload) {
    const response = await fetch(`${AUTH_API_URL}/support-request`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
    });

    const data = await response.json();
    if (!response.ok) {
        throw new Error(
            data.error || "No se pudo enviar la solicitud de soporte"
        );
    }

    return data;
}