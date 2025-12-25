import { Helmet } from 'react-helmet-async';
import { SignatureEditor } from '@/components/SignatureEditor';

const Index = () => {
  return (
    <>
      <Helmet>
        <title>BoloForms Signature Engine - Secure Document Signing</title>
        <meta name="description" content="Professional PDF signature injection engine with drag-and-drop fields, responsive coordinate mapping, and secure audit trails." />
      </Helmet>
      <SignatureEditor />
    </>
  );
};

export default Index;
