import styles from './App.module.scss';
import { FieldInput } from './components/field-input';

export const App: React.FunctionComponent = () => {
  return (
    <main className={styles.page}>
      <h1>FAFSA Application Form</h1>
      <form></form>
      <p>Scaffold in place — form implementation coming next.</p>
      <FieldInput
        legend="This is a test field"
        inputType={'date'}
        initialValue="Firstname"
      />
    </main>
  );
};

export default App;
