import { defineMessage, useVIntl } from '@modrinth/ui'

export function useModerationChinese() {
	const { formatMessage } = useVIntl()

	return (id: string, defaultMessage: string, values?: Record<string, unknown>) =>
		formatMessage(defineMessage({ id: `moderation.zh.${id}`, defaultMessage }), values)
}
