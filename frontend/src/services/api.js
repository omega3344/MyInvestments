const API_URL = import.meta.env.VITE_API_URL;

export async function apiRequest(path, options = {}, token = null) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || 'Erro na comunicação com o servidor');
  }

  return data;
}

export async function login(email, password) {
  return apiRequest('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export async function getCurrentUser(token) {
  return apiRequest('/api/auth/me', {}, token);
}

export async function getDashboardSummary(token) {
  return apiRequest('/api/dashboard/summary', {}, token);
}

export async function getInstitutions(token) {
  return apiRequest('/api/institutions', {}, token);
}

export async function createInstitution(token, institution) {
  return apiRequest(
    '/api/institutions',
    {
      method: 'POST',
      body: JSON.stringify(institution),
    },
    token,
  );
}

export async function updateInstitution(token, id, institution) {
  return apiRequest(
    `/api/institutions/${id}`,
    {
      method: 'PUT',
      body: JSON.stringify(institution),
    },
    token,
  );
}

export async function deleteInstitution(token, id) {
  return apiRequest(
    `/api/institutions/${id}`,
    {
      method: 'DELETE',
    },
    token,
  );
}
