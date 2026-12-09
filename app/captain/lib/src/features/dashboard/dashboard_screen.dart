import 'package:flutter/material.dart';
import '../../core/captain_tabs.dart';

class DashboardScreen extends StatelessWidget {
  const DashboardScreen({super.key});

  @override
  Widget build(BuildContext context) =>
      const CaptainTabs(initialTab: CaptainTab.home);
}
