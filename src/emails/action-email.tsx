import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Link,
  Preview,
  Section,
  Text,
} from 'react-email';

export type ActionEmailProps = {
  locale: string;
  appName: string;
  title: string;
  body: string;
  buttonLabel: string;
  url: string;
  /** Shown above the raw link, for clients that block buttons. */
  linkHint: string;
  footer: string;
};

const font = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

/** Single-action transactional email: verification, password reset, invitation. */
export function ActionEmail(props: ActionEmailProps) {
  return (
    <Html lang={props.locale}>
      <Head />
      <Preview>{props.body}</Preview>
      <Body style={{ backgroundColor: '#f5f5f5', fontFamily: font, margin: 0, padding: '32px 0' }}>
        <Container
          style={{
            backgroundColor: '#ffffff',
            border: '1px solid #e5e5e5',
            borderRadius: 12,
            maxWidth: 520,
            padding: 32,
          }}
        >
          <Text style={{ color: '#171717', fontSize: 14, fontWeight: 600, margin: 0 }}>
            {props.appName}
          </Text>
          <Heading as="h1" style={{ color: '#171717', fontSize: 22, margin: '24px 0 8px' }}>
            {props.title}
          </Heading>
          <Text style={{ color: '#404040', fontSize: 15, lineHeight: '24px', margin: 0 }}>
            {props.body}
          </Text>
          <Section style={{ margin: '24px 0' }}>
            <Button
              href={props.url}
              style={{
                backgroundColor: '#171717',
                borderRadius: 8,
                color: '#ffffff',
                fontSize: 14,
                fontWeight: 600,
                padding: '12px 20px',
              }}
            >
              {props.buttonLabel}
            </Button>
          </Section>
          <Text style={{ color: '#737373', fontSize: 12, lineHeight: '18px', margin: 0 }}>
            {props.linkHint}
            <br />
            <Link href={props.url} style={{ color: '#525252', wordBreak: 'break-all' }}>
              {props.url}
            </Link>
          </Text>
          <Hr style={{ borderColor: '#e5e5e5', margin: '24px 0' }} />
          <Text style={{ color: '#a3a3a3', fontSize: 12, margin: 0 }}>{props.footer}</Text>
        </Container>
      </Body>
    </Html>
  );
}
