import pandas as pd
import requests
import re
from collections import Counter
import json

def fetch_and_analyze_csv():
    """Fetch CSV data and analyze patterns for improved validation accuracy"""
    
    # Fetch the CSV data
    url = "https://hebbkx1anhila5yf.public.blob.vercel-storage.com/mix%20valid%20invalid-NcBEvzy4e1zG8vUFFgbxxDQXwcQEU2.csv"
    
    try:
        response = requests.get(url)
        response.raise_for_status()
        
        # Save to temporary file and read with pandas
        with open('/tmp/training_data.csv', 'wb') as f:
            f.write(response.content)
        
        df = pd.read_csv('/tmp/training_data.csv')
        
        print("=== TRAINING DATA ANALYSIS ===")
        print(f"Total records: {len(df)}")
        print(f"Columns: {list(df.columns)}")
        print("\nFirst 5 rows:")
        print(df.head())
        
        # Analyze Custom Reason patterns
        reason_counts = df['Custom Reason'].value_counts()
        print(f"\n=== VALIDATION OUTCOMES ===")
        for reason, count in reason_counts.items():
            print(f"{reason}: {count} ({count/len(df)*100:.1f}%)")
        
        # Analyze email patterns
        print(f"\n=== EMAIL PATTERN ANALYSIS ===")
        valid_emails = df[df['Custom Reason'] == 'Accepted']['email'].dropna()
        invalid_emails = df[df['Custom Reason'] != 'Accepted']['email'].dropna()
        
        print(f"Valid emails: {len(valid_emails)}")
        print(f"Invalid emails: {len(invalid_emails)}")
        
        # Extract domain patterns
        valid_domains = [email.split('@')[1].lower() if '@' in str(email) else '' for email in valid_emails]
        invalid_domains = [email.split('@')[1].lower() if '@' in str(email) else '' for email in invalid_emails]
        
        valid_domain_counts = Counter([d for d in valid_domains if d])
        invalid_domain_counts = Counter([d for d in invalid_domains if d])
        
        print(f"\nTop valid domains:")
        for domain, count in valid_domain_counts.most_common(10):
            print(f"  {domain}: {count}")
            
        print(f"\nTop invalid domains:")
        for domain, count in invalid_domain_counts.most_common(10):
            print(f"  {domain}: {count}")
        
        # Analyze phone patterns
        print(f"\n=== PHONE PATTERN ANALYSIS ===")
        valid_phones = df[df['Custom Reason'] == 'Accepted']['phone'].dropna()
        invalid_phones = df[df['Custom Reason'] != 'Accepted']['phone'].dropna()
        
        print(f"Valid phones: {len(valid_phones)}")
        print(f"Invalid phones: {len(invalid_phones)}")
        
        # Analyze phone formats
        valid_phone_patterns = []
        invalid_phone_patterns = []
        
        for phone in valid_phones:
            phone_str = str(phone)
            if phone_str.startswith('+1'):
                valid_phone_patterns.append('international')
            elif len(phone_str) == 10:
                valid_phone_patterns.append('domestic_10')
            elif len(phone_str) == 11:
                valid_phone_patterns.append('domestic_11')
            else:
                valid_phone_patterns.append('other')
        
        for phone in invalid_phones:
            phone_str = str(phone)
            if phone_str.startswith('+1'):
                invalid_phone_patterns.append('international')
            elif len(phone_str) == 10:
                invalid_phone_patterns.append('domestic_10')
            elif len(phone_str) == 11:
                invalid_phone_patterns.append('domestic_11')
            else:
                invalid_phone_patterns.append('other')
        
        valid_phone_pattern_counts = Counter(valid_phone_patterns)
        invalid_phone_pattern_counts = Counter(invalid_phone_patterns)
        
        print(f"\nValid phone patterns:")
        for pattern, count in valid_phone_pattern_counts.items():
            print(f"  {pattern}: {count}")
            
        print(f"\nInvalid phone patterns:")
        for pattern, count in invalid_phone_pattern_counts.items():
            print(f"  {pattern}: {count}")
        
        # Generate training insights
        training_insights = {
            'total_records': len(df),
            'acceptance_rate': len(df[df['Custom Reason'] == 'Accepted']) / len(df),
            'valid_domains': list(valid_domain_counts.keys())[:20],
            'invalid_domains': list(invalid_domain_counts.keys())[:20],
            'valid_phone_patterns': dict(valid_phone_pattern_counts),
            'invalid_phone_patterns': dict(invalid_phone_pattern_counts),
            'email_validation_rules': {
                'trusted_domains': [d for d, c in valid_domain_counts.most_common(10)],
                'suspicious_domains': [d for d, c in invalid_domain_counts.most_common(10)],
                'min_domain_confidence': 0.7
            },
            'phone_validation_rules': {
                'preferred_formats': ['international', 'domestic_10'],
                'min_length': 10,
                'max_length': 15
            }
        }
        
        # Save insights for the validation system
        with open('/tmp/training_insights.json', 'w') as f:
            json.dump(training_insights, f, indent=2)
        
        print(f"\n=== TRAINING INSIGHTS GENERATED ===")
        print(f"Acceptance rate: {training_insights['acceptance_rate']:.1%}")
        print(f"Training insights saved for validation system")
        
        return training_insights
        
    except Exception as e:
        print(f"Error analyzing training data: {e}")
        return None

if __name__ == "__main__":
    insights = fetch_and_analyze_csv()
