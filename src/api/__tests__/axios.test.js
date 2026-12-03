import { afterEach, describe, it, expect } from 'vitest';
import { api, setApiActiveTenantId, setAccessToken } from '../axios';

async function echoRequestHeaders(config) {
    return { data: config.headers.toJSON(), status: 200, config };
}

describe('axios api utility', () => {
    afterEach(() => {
        localStorage.clear();
        setApiActiveTenantId(null);
        setAccessToken(null);
    });

    it('envía la autorización y la institución activa en una petición', async () => {
        setAccessToken('test-token');
        setApiActiveTenantId('test-tenant');

        const { data: headers } = await api.get('/api/v1/auth/me/', { adapter: echoRequestHeaders });

        expect(headers.Authorization).toBe('Bearer test-token');
        expect(headers['X-Tenant-ID']).toBe('test-tenant');
    });

    it('envía la institución seleccionada antes del login sin autorización', async () => {
        setApiActiveTenantId('tenant-2');

        const { data: headers } = await api.post('/api/v1/auth/login/', {}, { adapter: echoRequestHeaders });

        expect(headers.Authorization).toBeUndefined();
        expect(headers['X-Tenant-ID']).toBe('tenant-2');
    });

    it('omite ambas cabeceras en peticiones sin sesión ni institución', async () => {
        const { data: headers } = await api.get('/api/v1/auth/me/', { adapter: echoRequestHeaders });

        expect(headers.Authorization).toBeUndefined();
        expect(headers['X-Tenant-ID']).toBeUndefined();
    });

    it('storage persistence check on setActiveTenantId', () => {
        localStorage.setItem('auth', JSON.stringify({ access: 'abc' }));
        setApiActiveTenantId('tenant-999');
        const auth = JSON.parse(localStorage.getItem('auth'));
        expect(auth.active_tenant_id).toBe('tenant-999');
    });

    it('does nothing on setActiveTenantId if no auth local storage', () => {
        setApiActiveTenantId('tenant-888');
        expect(localStorage.getItem('auth')).toBeNull();
    });
});
