import 'package:flutter/material.dart';

import '../app_palette.dart';

class AuthBrand extends StatelessWidget {
  const AuthBrand({super.key});

  @override
  Widget build(BuildContext context) => Column(
    mainAxisSize: MainAxisSize.min,
    children: [
      Image.asset(
        'assets/images/pickus_logo.png',
        width: 144,
        height: 48,
        fit: BoxFit.contain,
        semanticLabel: 'Pickus',
      ),
      const Text(
        'Captain App',
        style: TextStyle(color: AppPalette.navy, fontSize: 14),
      ),
    ],
  );
}
