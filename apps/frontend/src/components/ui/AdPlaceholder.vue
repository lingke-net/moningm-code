<template>
	<div class="wrapper relative mb-3 flex w-full justify-center rounded-2xl">
		<div
			class="flex max-h-[250px] min-h-[250px] min-w-[300px] max-w-[300px] flex-col items-center justify-center gap-3 rounded-2xl border border-solid border-surface-4 bg-surface-3 px-5 text-center"
		>
			<p class="text-lg font-bold text-contrast">{{ formatMessage(messages.title) }}</p>
			<p class="text-sm text-secondary">{{ formatMessage(messages.description) }}</p>
		</div>
	</div>
</template>
<script setup>
import { defineMessages, useVIntl } from '@modrinth/ui'

const messages = defineMessages({
	title: {
		id: 'ad-placeholder.title',
		defaultMessage: 'Moningm AD',
	},
	description: {
		id: 'ad-placeholder.description',
		defaultMessage: '我们暂时不提供任何形式的广告服务，只为提供更加完美的浏览体验。',
	},
})

const { formatMessage } = useVIntl()
</script>
<style>
@media (max-width: 1024px) {
	.wrapper {
		display: none;
	}
}

.wrapper > * {
	box-shadow: var(--shadow-card);
}
</style>
