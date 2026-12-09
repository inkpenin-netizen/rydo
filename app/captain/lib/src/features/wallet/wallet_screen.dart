import 'package:flutter/material.dart';
import '../../core/captain_tabs.dart';

class WalletScreen extends StatelessWidget {
  const WalletScreen({super.key});

  @override
  Widget build(BuildContext context) =>
      const CaptainTabs(initialTab: CaptainTab.wallet);
}
