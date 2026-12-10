import 'package:flutter/material.dart';

class MedicalHomeScreen extends StatelessWidget {
  const MedicalHomeScreen({super.key});

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Medical')),
    body: Center(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Image.asset(
            'assets/images/pickus_logo.png',
            width: 172,
            height: 64,
            fit: BoxFit.contain,
            semanticLabel: 'Pickus',
          ),
          const SizedBox(height: 16),
          const Text('Welcome to Medical'),
        ],
      ),
    ),
  );
}
