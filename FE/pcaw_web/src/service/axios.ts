
import { createClient } from '@/libs/supabase/client';
import axios from 'axios';

export const api = axios.create({
    baseURL: process.env.NEXT_PUBLIC_DOTNET_API_URL,
    headers: { 'Content-Type': 'application/json' },
    withCredentials: true,
});

api.interceptors.request.use(
    async config => {
        const supabase = createClient();

        const {
            data: { session },
        } = await supabase.auth.getSession();

        if (session?.access_token) {
            config.headers.Authorization =
                `Bearer ${session.access_token}`;
        }

        return config;
    },
    error => Promise.reject(error)
);

api.interceptors.response.use(
    res => res,
    err => {
        const serverMsg =
            err?.response?.data?.Message ||
            err?.response?.data?.message;

        if (serverMsg) {
            err.message = serverMsg;
        }

        return Promise.reject(err);
    }
);