'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';

export function useUpdateParam() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  return (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set(key, value);
    router.push(pathname + '?' + params.toString());
  };
}
