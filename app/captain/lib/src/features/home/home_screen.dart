import 'package:flutter/material.dart';

import '../../core/captain_tabs.dart';

class CaptainHomeScreen extends StatelessWidget {
  const CaptainHomeScreen({super.key});

  @override
  Widget build(BuildContext context) =>
      const CaptainTabs(initialTab: CaptainTab.home);
}
