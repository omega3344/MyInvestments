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

export async function getAssets(token, search = '', type = '') {
  const params = new URLSearchParams();

  if (search) params.set('search', search);
  if (type) params.set('type', type);

  const query = params.toString();

  return apiRequest(`/api/assets${query ? `?${query}` : ''}`, {}, token);
}

export async function createAsset(token, asset) {
  return apiRequest(
    '/api/assets',
    {
      method: 'POST',
      body: JSON.stringify(asset),
    },
    token,
  );
}

export async function updateAsset(token, id, asset) {
  return apiRequest(
    `/api/assets/${id}`,
    {
      method: 'PUT',
      body: JSON.stringify(asset),
    },
    token,
  );
}

export async function deleteAsset(token, id) {
  return apiRequest(
    `/api/assets/${id}`,
    {
      method: 'DELETE',
    },
    token,
  );
}

export async function getTransactions(token, filters = {}) {
  const params = new URLSearchParams();

  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      params.set(key, value);
    }
  });

  const query = params.toString();

  return apiRequest(`/api/transactions${query ? `?${query}` : ''}`, {}, token);
}

export async function createTransaction(token, transaction) {
  return apiRequest(
    '/api/transactions',
    {
      method: 'POST',
      body: JSON.stringify(transaction),
    },
    token,
  );
}

export async function voidTransaction(token, id, reason) {
  return apiRequest(
    `/api/transactions/${id}/void`,
    {
      method: 'POST',
      body: JSON.stringify({ reason }),
    },
    token,
  );
}

export async function getPositions(token) {
  return apiRequest('/api/transactions/positions', {}, token);
}

export async function getIncome(token, filters = {}) {
  const params = new URLSearchParams();

  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      params.set(key, value);
    }
  });

  const query = params.toString();

  return apiRequest(`/api/income${query ? `?${query}` : ''}`, {}, token);
}

export async function createIncome(token, income) {
  return apiRequest(
    '/api/income',
    {
      method: 'POST',
      body: JSON.stringify(income),
    },
    token,
  );
}

export async function updateIncome(token, id, income) {
  return apiRequest(
    `/api/income/${id}`,
    {
      method: 'PUT',
      body: JSON.stringify(income),
    },
    token,
  );
}

export async function deleteIncome(token, id) {
  return apiRequest(
    `/api/income/${id}`,
    {
      method: 'DELETE',
    },
    token,
  );
}

export async function getIncomeSummary(token, filters = {}) {
  const params = new URLSearchParams();

  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      params.set(key, value);
    }
  });

  const query = params.toString();

  return apiRequest(
    `/api/income/summary${query ? `?${query}` : ''}`,
    {},
    token,
  );
}

export async function getIncomeAnalytics(token, filters = {}) {
  const params = new URLSearchParams();

  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      params.set(key, value);
    }
  });

  const query = params.toString();

  return apiRequest(
    `/api/income/analytics${query ? `?${query}` : ''}`,
    {},
    token,
  );
}
