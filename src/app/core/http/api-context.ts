import { HttpContextToken } from '@angular/common/http';

export const ANONYMOUS = new HttpContextToken(() => false);
export const NO_RETRY = new HttpContextToken(() => false);
export const STREAM = new HttpContextToken(() => false);
export const SKIP_NOTIFICATION = new HttpContextToken(() => false);
export const HANDLE_DENIAL = new HttpContextToken(() => false);
export const REFRESH_MEDIA_READ = new HttpContextToken(() => false);
