import 'package:flutter/material.dart';
import '../../core/captain_locale.dart';

class LegalInfoScreen extends StatelessWidget {
  const LegalInfoScreen({super.key, required this.disclaimer});
  final bool disclaimer;

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: CaptainText(disclaimer ? 'Disclaimer' : 'Privacy policy'),
    ),
    body: ListView(
      padding: const EdgeInsets.all(20),
      children: [
        const Card(
          child: Padding(
            padding: EdgeInsets.all(16),
            child: CaptainText(
              'Development notice — this is not a finalized public policy. Add the service operator’s identity, contact details, retention schedule, and legal review before launch.',
            ),
          ),
        ),
        if (!disclaimer) ...[
          _section(
            context,
            'Information stored',
            'The service stores your phone number, name, email, city, profile photo, availability, KYC documents, vehicle details, order activity, support tickets and incident reports. Sign-in uses signed session tokens and a server-side session version.',
          ),
          _section(
            context,
            'How it is used',
            'The data supports sign-in, showing delivery requests, order progress, earnings totals, account settings, and support tickets. Google Maps receives a destination when you choose Open Google Maps.',
          ),
          _section(
            context,
            'Storage and sharing',
            'The app and administration dashboard use a shared PostgreSQL backend. KYC documents are private and accessible to authorized reviewers. Firebase verifies your phone number, and Google Maps receives destinations when navigation is opened.',
          ),
          _section(
            context,
            'Your choices',
            'You can update your profile and notification preference in Settings and Profile. Account deletion removes profile details and private documents and disables sign-in. Unresolved deliveries must be completed first. Historical delivery records and a disabled account reference remain.',
          ),
          _section(
            context,
            'Contact',
            'A service operator and privacy contact have not been configured. Use the in-app ticket form for development feedback; it is not monitored as an emergency channel.',
          ),
        ] else ...[
          _section(
            context,
            'Delivery information',
            'Order details, addresses, navigation results, timing, and earnings in this development app may be incomplete or sample data. Confirm the destination and package details before travelling or handing over medicines.',
          ),
          _section(
            context,
            'Medical and emergency use',
            'This app does not provide medical advice or emergency dispatch. The SOS control is not connected to emergency services. Contact local emergency services directly if someone is in immediate danger.',
          ),
          _section(
            context,
            'Payments and proof',
            'Wallet figures are derived from delivered order fees. No payout service is connected. Customer delivery proof is not independently verified in this development system.',
          ),
        ],
      ],
    ),
  );

  Widget _section(BuildContext context, String title, String body) => Padding(
    padding: const EdgeInsets.only(top: 18),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        CaptainText(title, style: Theme.of(context).textTheme.titleMedium),
        const SizedBox(height: 6),
        CaptainText(body),
      ],
    ),
  );
}
