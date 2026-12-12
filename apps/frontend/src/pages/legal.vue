<template>
	<div class="normal-page">
		<div class="normal-page__sidebar">
			<NavStack
				:items="[
					{ type: 'heading', label: '协议与服务声明' },
					{ link: '/legal/terms', label: '使用条款', icon: HeartHandshakeIcon },
					{ link: '/legal/rules', label: '内容规范', icon: ScaleIcon },
					{ link: '/legal/copyright', label: '版权政策', icon: CopyrightIcon },
					{ link: '/legal/security', label: '安全公告', icon: ShieldIcon },
					{ type: 'heading', label: '隐私条款' },
					{ link: '/legal/privacy', label: '隐私政策', icon: LockIcon },
				]"
			/>
		</div>
		<div class="normal-page__content">
			<NuxtPage class="universal-card" :route="route" />
		</div>
	</div>
</template>

<script setup>
import {
	CopyrightIcon,
	CurrencyIcon,
	HeartHandshakeIcon,
	InfoIcon,
	LockIcon,
	ScaleIcon,
	ShieldIcon,
} from '@modrinth/assets'

import NavStack from '~/components/ui/NavStack.vue'

const route = useNativeRoute()
</script>

<style lang="scss" scoped>
.normal-page__content :deep(a) {
	color: var(--color-link);
	text-decoration: underline;

	&:focus-visible,
	&:hover {
		color: var(--color-link-hover);
	}

	&:active {
		color: var(--color-link-active);
	}
}
</style>
