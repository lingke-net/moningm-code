<template>
	<div>
		<h2 class="m-0 text-xl font-semibold text-contrast">
			{{ formatMessage(commonSettingsMessages.language) }}
		</h2>

		<Admonition type="warning" class="mb-4 mt-2">
			切换网站语言后，若一些内容译文暂缺，将以英文显示。本网站本地化工作尚在进行中，因此某些语言的部分内容可能仍显示为英文。
		</Admonition>

		<p class="m-0 mb-4 text-secondary">
			选择你偏好的网站语言。翻译工作由 Moningm 完成。
		</p>

		<LanguageSettingsSelector
			:product="product"
			:current-locale="locale"
			:locales="LOCALES"
			:on-locale-change="onLocaleChange"
			:coverage-by-locale="languageCoverage[product]"
		/>
	</div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import { Admonition, AutoLink, IntlFormatted } from '#ui/components/base'
import { LOCALES, useVIntl } from '#ui/composables'
import { injectI18n, injectUserPreferences } from '#ui/providers'
import { commonSettingsMessages, languageSelectorMessages } from '#ui/utils'

import { languageCoverage } from './language-settings-coverage.generated'
import LanguageSettingsSelector from './language-settings-selector.vue'

const props = defineProps<{
	product: 'app' | 'website'
	persistLocale?: (locale: string) => void | Promise<void>
}>()

const { formatMessage } = useVIntl()
const { locale, setLocale } = injectI18n()
const { updatePreferences } = injectUserPreferences()
const platform = computed(() =>
	formatMessage(
		props.product === 'app'
			? languageSelectorMessages.platformApp
			: languageSelectorMessages.platformSite,
	),
)

async function onLocaleChange(newLocale: string): Promise<void> {
	await updatePreferences({ localization: { locale: newLocale } })
	await setLocale(newLocale, { persist: true })
	await props.persistLocale?.(newLocale)
}
</script>
