import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'

import { injectModrinthClient } from '#ui/providers'

interface CaptchaGlobals {
	captcha_id?: string
}

export function useGlobals() {
	const client = injectModrinthClient()

	const query = useQuery({
		queryKey: ['auth-globals'] as const,
		queryFn: () => client.labrinth.globals_internal.get(),
		staleTime: 1000 * 60 * 5,
	})

	const data = computed(() => {
		const globals = query.data.value as (typeof query.data.value & CaptchaGlobals) | undefined

		return {
			...globals,
			captcha_enabled: globals?.captcha_enabled ?? true,
			captcha_id: globals?.captcha_id,
		}
	})

	return { ...query, data }
}
